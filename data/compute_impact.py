import collections
import datetime as dt
import json
import os
from dataclasses import dataclass, field
from statistics import median
from typing import Any, Dict, Iterable, List, Tuple


WINDOW_DAYS = 90


@dataclass
class WeeklyActivity:
    week_start: dt.date
    prs_merged: int = 0
    reviews: int = 0


@dataclass
class EngineerStats:
    name: str
    merged_prs: int = 0
    review_count: int = 0
    unique_people_reviewed: set = field(default_factory=set)
    directories_touched: collections.Counter = field(default_factory=collections.Counter)
    complexities: List[int] = field(default_factory=list)
    discussion_comments: int = 0
    weekly_activity: Dict[dt.date, WeeklyActivity] = field(default_factory=dict)


def load_raw_data(path: str) -> Dict[str, Any]:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def classify_complexity(files_changed: int, lines_changed: int) -> int:
    """
    Map PR size to a numeric complexity bucket: 1 (small), 2 (medium), 3 (large).
    """
    if files_changed <= 3 and lines_changed <= 150:
        return 1
    if files_changed <= 10 and lines_changed <= 600:
        return 2
    return 3


def week_start(date: dt.datetime) -> dt.date:
    # Use ISO week starting Monday
    return (date - dt.timedelta(days=date.weekday())).date()


def aggregate_stats(raw: Dict[str, Any]) -> Tuple[Dict[str, EngineerStats], dt.datetime, dt.datetime]:
    prs = raw.get("pull_requests", [])
    if not prs:
        return {}, dt.datetime.now(dt.timezone.utc), dt.datetime.now(dt.timezone.utc)

    merged_dates = []
    engineers: Dict[str, EngineerStats] = {}

    for pr in prs:
        author = pr.get("author")
        if not author:
            continue

        merged_at_raw = pr.get("merged_at")
        if not merged_at_raw:
            continue

        merged_dt = dt.datetime.fromisoformat(merged_at_raw.replace("Z", "+00:00")).astimezone(dt.timezone.utc)
        merged_dates.append(merged_dt)

        additions = pr.get("additions") or 0
        deletions = pr.get("deletions") or 0
        files_changed = pr.get("changed_files") or 0
        lines_changed = additions + deletions
        complexity_bucket = classify_complexity(files_changed, lines_changed)

        eng = engineers.setdefault(author, EngineerStats(name=author))
        eng.merged_prs += 1
        eng.complexities.append(complexity_bucket)

        # Directories from file paths
        for file_info in pr.get("files") or []:
            filename = file_info.get("filename") or ""
            top_level = filename.split("/", 1)[0] if "/" in filename else filename
            if top_level:
                eng.directories_touched[top_level] += 1

        # Discussion richness: review comments + issue comments
        eng.discussion_comments += len(pr.get("comments") or [])
        for review in pr.get("reviews") or []:
            # Every review has a body & state; treat as one discussion unit
            if review.get("body"):
                eng.discussion_comments += 1

        # Weekly PR activity
        ws = week_start(merged_dt)
        week_stats = eng.weekly_activity.setdefault(ws, WeeklyActivity(week_start=ws))
        week_stats.prs_merged += 1

        # Collaboration: reviews this PR received from other engineers
        for review in pr.get("reviews") or []:
            reviewer = (review.get("user") or {}).get("login")
            if reviewer and reviewer != author:
                reviewer_eng = engineers.setdefault(reviewer, EngineerStats(name=reviewer))
                reviewer_eng.review_count += 1
                reviewer_eng.unique_people_reviewed.add(author)
                # Weekly review activity for reviewer
                ws_r = week_start(merged_dt)
                week_stats_r = reviewer_eng.weekly_activity.setdefault(ws_r, WeeklyActivity(week_start=ws_r))
                week_stats_r.reviews += 1

    start = min(merged_dates)
    end = max(merged_dates)
    return engineers, start, end


def normalize(values: Iterable[float]) -> Dict[str, float]:
    # values is mapping-like? We'll pass dict of name->value, so update signature:
    raise NotImplementedError


def normalize_metric(raw_values: Dict[str, float]) -> Dict[str, float]:
    """
    Normalize a per-engineer metric dict to 0-1.
    If all values are equal or zero, return 0 for everyone.
    """
    if not raw_values:
        return {}

    vals = list(raw_values.values())
    min_v, max_v = min(vals), max(vals)
    if max_v <= 0 or max_v == min_v:
        return {k: 0.0 for k in raw_values}

    return {k: (v - min_v) / (max_v - min_v) for k, v in raw_values.items()}


def compute_scores(engineers: Dict[str, EngineerStats], window_start: dt.datetime, window_end: dt.datetime) -> Dict[str, Any]:
    # Raw metric maps
    merged_prs_map: Dict[str, float] = {}
    median_complexity_map: Dict[str, float] = {}
    discussion_map: Dict[str, float] = {}
    review_count_map: Dict[str, float] = {}
    unique_reviewed_map: Dict[str, float] = {}
    breadth_map: Dict[str, float] = {}
    consistency_map: Dict[str, float] = {}

    for name, stats in engineers.items():
        merged_prs_map[name] = float(stats.merged_prs)
        if stats.complexities:
            median_complexity_map[name] = float(median(stats.complexities))
        else:
            median_complexity_map[name] = 0.0

        discussion_map[name] = float(stats.discussion_comments)
        review_count_map[name] = float(stats.review_count)
        unique_reviewed_map[name] = float(len(stats.unique_people_reviewed))
        breadth_map[name] = float(len(stats.directories_touched))
        # Active weeks: weeks where they had PRs or reviews
        consistency_map[name] = float(len([w for w in stats.weekly_activity.values() if (w.prs_merged + w.reviews) > 0]))

    # Normalized metrics (0-1)
    n_merged = normalize_metric(merged_prs_map)
    n_complexity = normalize_metric(median_complexity_map)
    n_discussion = normalize_metric(discussion_map)
    n_reviews = normalize_metric(review_count_map)
    n_unique_reviewed = normalize_metric(unique_reviewed_map)
    n_breadth = normalize_metric(breadth_map)
    n_consistency = normalize_metric(consistency_map)

    # Component scores
    shipping_component: Dict[str, float] = {}
    collaboration_component: Dict[str, float] = {}
    breadth_component: Dict[str, float] = {}
    consistency_component: Dict[str, float] = {}

    for name in engineers.keys():
        shipping_component[name] = (
            (n_merged.get(name, 0.0) + n_complexity.get(name, 0.0) + n_discussion.get(name, 0.0)) / 3.0
        )
        collaboration_component[name] = (
            (n_reviews.get(name, 0.0) + n_unique_reviewed.get(name, 0.0)) / 2.0
        )
        breadth_component[name] = n_breadth.get(name, 0.0)
        consistency_component[name] = n_consistency.get(name, 0.0)

    # Weighted impact score
    engineers_payload: List[Dict[str, Any]] = []
    for name, stats in engineers.items():
        shipping = shipping_component.get(name, 0.0)
        collaboration = collaboration_component.get(name, 0.0)
        breadth = breadth_component.get(name, 0.0)
        consistency = consistency_component.get(name, 0.0)

        impact_score_0_1 = (
            0.40 * shipping
            + 0.25 * collaboration
            + 0.20 * breadth
            + 0.15 * consistency
        )

        # Weekly activity sorted by week_start
        weekly = sorted(stats.weekly_activity.values(), key=lambda w: w.week_start)
        weekly_payload = [
            {
                "week_start": w.week_start.isoformat(),
                "prs_merged": w.prs_merged,
                "reviews": w.reviews,
            }
            for w in weekly
        ]

        dirs_payload = [
            {"name": d, "pr_count": c} for d, c in stats.directories_touched.items()
        ]

        # Recent PRs: pick up to last 10 PRs for this engineer from raw? For simplicity, we only include counts here.
        # The frontend can still show meaningful aggregates without individual PR links.

        engineers_payload.append(
            {
                "name": name,
                "impact_score": round(impact_score_0_1 * 100, 1),
                "shipping_score": round(shipping, 3),
                "collaboration_score": round(collaboration, 3),
                "breadth_score": round(breadth, 3),
                "consistency_score": round(consistency, 3),
                "merged_prs": stats.merged_prs,
                "review_count": stats.review_count,
                "unique_people_reviewed": len(stats.unique_people_reviewed),
                "directories": len(stats.directories_touched),
                "active_weeks": int(consistency_map.get(name, 0.0)),
                "median_pr_complexity": median(stats.complexities) if stats.complexities else 0.0,
                "discussion_richness": stats.discussion_comments,
                "weekly_activity": weekly_payload,
                "directories_touched": dirs_payload,
            }
        )

    # Sort by impact score descending
    engineers_payload.sort(key=lambda e: e["impact_score"], reverse=True)

    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "window_days": WINDOW_DAYS,
        "window_start": window_start.isoformat(),
        "window_end": window_end.isoformat(),
        "engineers": engineers_payload,
        "methodology": {
            "weights": {
                "shipping": 0.40,
                "collaboration": 0.25,
                "breadth": 0.20,
                "consistency": 0.15,
            },
            "shipping_components": ["merged_prs", "median_pr_complexity", "discussion_richness"],
            "collaboration_components": ["review_count", "unique_people_reviewed"],
            "breadth_components": ["distinct_top_level_directories_touched"],
            "consistency_components": ["active_weeks"],
        },
    }


def main() -> None:
    base_dir = os.path.dirname(__file__)
    raw_path = os.path.join(base_dir, "raw_pr_data.json")
    if not os.path.exists(raw_path):
        raise SystemExit(
            f"raw_pr_data.json not found at {raw_path}. Run fetch_github_data.py first."
        )

    raw = load_raw_data(raw_path)
    engineers, start, end = aggregate_stats(raw)
    impact = compute_scores(engineers, start, end)

    # Write to data/impact_data.json
    impact_path = os.path.join(base_dir, "impact_data.json")
    with open(impact_path, "w", encoding="utf-8") as f:
        json.dump(impact, f, indent=2)

    print("Wrote impact data to", impact_path)

    # Also write a copy into frontend/public for the dashboard to consume
    frontend_public = os.path.join(os.path.dirname(base_dir), "frontend", "public")
    os.makedirs(frontend_public, exist_ok=True)
    frontend_impact_path = os.path.join(frontend_public, "impact_data.json")
    with open(frontend_impact_path, "w", encoding="utf-8") as f:
        json.dump(impact, f, indent=2)

    print("Wrote impact data copy to", frontend_impact_path)


if __name__ == "__main__":
    main()

