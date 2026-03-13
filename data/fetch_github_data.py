"""
fetch_github_data.py
--------------------
Fetches merged PRs from PostHog/posthog using the GitHub GraphQL API.

GraphQL batches 50 PRs + their files, reviews, and comments in ONE request,
reducing total HTTP calls from ~3,200 (REST) to ~16-20, and fetch time from
35+ minutes to ~30-60 seconds.
"""

import datetime as dt
import json
import os
import time
from typing import Any, Dict, List, Optional

import requests


OWNER = "PostHog"
REPO  = "posthog"
GRAPHQL_URL = "https://api.github.com/graphql"

# PRs per page — 50 is a good balance between query complexity and throughput.
PAGE_SIZE = 50

# Checkpoint: save progress to disk every N pages so a crash never loses data.
CHECKPOINT_EVERY_PAGES = 3

DATA_DIR        = os.path.dirname(os.path.abspath(__file__))
CHECKPOINT_FILE = os.path.join(DATA_DIR, "_checkpoint.json")
OUTPUT_FILE     = os.path.join(DATA_DIR, "raw_pr_data.json")


# ── GraphQL query ─────────────────────────────────────────────────────────────

GRAPHQL_QUERY = """
query FetchMergedPRs($cursor: String) {
  repository(owner: "%s", name: "%s") {
    pullRequests(
      first: %d
      states: [MERGED]
      after: $cursor
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        number
        title
        url
        mergedAt
        createdAt
        additions
        deletions
        changedFiles
        author {
          login
        }
        files(first: 100) {
          nodes {
            path
            additions
            deletions
          }
        }
        reviews(first: 100) {
          nodes {
            author {
              login
            }
            state
            body
            submittedAt
          }
        }
        comments(first: 100) {
          nodes {
            author {
              login
            }
            body
          }
        }
      }
    }
  }
  rateLimit {
    remaining
    resetAt
    cost
    limit
  }
}
""" % (OWNER, REPO, PAGE_SIZE)


# ── helpers ───────────────────────────────────────────────────────────────────

def _get_headers() -> Dict[str, str]:
    token = os.getenv("GITHUB_TOKEN")
    if not token:
        raise RuntimeError(
            "GITHUB_TOKEN environment variable is not set.\n"
            "Set it with:  set GITHUB_TOKEN=your_token_here"
        )
    return {
        "Authorization": f"Bearer {token}",
        "Content-Type":  "application/json",
        "User-Agent":    "engineering-impact-dashboard",
    }


def _iso_to_dt(value: Optional[str]) -> Optional[dt.datetime]:
    if not value:
        return None
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(dt.timezone.utc)


def _run_graphql(cursor: Optional[str], headers: Dict[str, str]) -> Dict:
    """Execute one page of the GraphQL query."""
    payload = {
        "query":     GRAPHQL_QUERY,
        "variables": {"cursor": cursor},
    }
    for attempt in range(1, 4):
        try:
            resp = requests.post(GRAPHQL_URL, headers=headers,
                                 json=payload, timeout=30)
        except requests.RequestException as exc:
            print(f"  [Network error attempt {attempt}/3]: {exc}", flush=True)
            time.sleep(5 * attempt)
            continue

        if resp.status_code == 429 or (resp.status_code == 403 and
                                        "rate limit" in resp.text.lower()):
            retry_after = int(resp.headers.get("Retry-After", 60))
            print(f"  [Rate-limited] Waiting {retry_after}s (attempt {attempt}/3)…",
                  flush=True)
            time.sleep(retry_after)
            continue

        resp.raise_for_status()
        data = resp.json()

        if "errors" in data:
            print(f"  [GraphQL errors]: {data['errors']}", flush=True)
            # Don't retry on query errors — they won't self-resolve.
            return {}

        return data

    raise RuntimeError("GraphQL request failed after 3 retries.")


def _normalise_pr(node: Dict) -> Dict[str, Any]:
    """Convert a GraphQL PR node into the same shape that compute_impact.py expects."""
    author = (node.get("author") or {}).get("login", "unknown")

    files = [
        {
            "filename":  f["path"],
            "additions": f.get("additions", 0),
            "deletions": f.get("deletions", 0),
        }
        for f in (node.get("files") or {}).get("nodes", [])
    ]

    reviews = [
        {
            "user":  {"login": (r.get("author") or {}).get("login", "unknown")},
            "state": r.get("state", ""),
            "body":  r.get("body", "") or "",
        }
        for r in (node.get("reviews") or {}).get("nodes", [])
    ]

    comments = [
        {
            "user": {"login": (c.get("author") or {}).get("login", "unknown")},
            "body": c.get("body", "") or "",
        }
        for c in (node.get("comments") or {}).get("nodes", [])
    ]

    return {
        "number":        node["number"],
        "title":         node.get("title"),
        "html_url":      node.get("url"),
        "author":        author,
        "merged_at":     node.get("mergedAt"),
        "created_at":    node.get("createdAt"),
        "additions":     node.get("additions"),
        "deletions":     node.get("deletions"),
        "changed_files": node.get("changedFiles"),
        "files":         files,
        "reviews":       reviews,
        "comments":      comments,
    }


# ── checkpoint helpers ────────────────────────────────────────────────────────

def _save_checkpoint(prs: List[Dict], cursor: Optional[str], cutoff_iso: str) -> None:
    with open(CHECKPOINT_FILE, "w", encoding="utf-8") as f:
        json.dump({"cursor": cursor, "cutoff_iso": cutoff_iso,
                   "pull_requests": prs}, f)


def _load_checkpoint(cutoff_iso: str) -> Optional[Dict]:
    if not os.path.exists(CHECKPOINT_FILE):
        return None
    with open(CHECKPOINT_FILE, "r", encoding="utf-8") as f:
        cp = json.load(f)
    if cp.get("cutoff_iso") != cutoff_iso:
        print("[Info] Checkpoint window mismatch — starting fresh.")
        return None
    return cp


def _clear_checkpoint() -> None:
    if os.path.exists(CHECKPOINT_FILE):
        os.remove(CHECKPOINT_FILE)


# ── main fetch ────────────────────────────────────────────────────────────────

def fetch_merged_prs(days: int = 90) -> List[Dict[str, Any]]:
    headers = _get_headers()
    cutoff   = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)
    cutoff_iso = cutoff.isoformat()

    # Resume from checkpoint if available.
    cp = _load_checkpoint(cutoff_iso)
    if cp:
        all_prs: List[Dict] = cp["pull_requests"]
        cursor: Optional[str] = cp["cursor"]
        print(f"\n[Resume] {len(all_prs)} PRs already in checkpoint. "
              f"Resuming with cursor {cursor!r}.")
    else:
        all_prs = []
        cursor  = None

    print(f"\nWindow : last {days} days  (cutoff: {cutoff.strftime('%Y-%m-%d')})")
    print(f"Endpoint: {GRAPHQL_URL}")
    print("-" * 55)

    page_num   = 0
    start_time = time.time()

    while True:
        page_num += 1
        print(f"[Page {page_num}] querying…", end=" ", flush=True)

        result = _run_graphql(cursor, headers)
        if not result:
            print("Empty result — stopping.")
            break

        repo_data = result.get("data", {}).get("repository", {})
        pr_conn   = repo_data.get("pullRequests", {})
        page_info = pr_conn.get("pageInfo", {})
        nodes     = pr_conn.get("nodes", [])

        # Print rate-limit info
        rl = result.get("data", {}).get("rateLimit", {})
        if rl:
            print(f"cost={rl.get('cost')}  remaining={rl.get('remaining')}  "
                  f"resets={rl.get('resetAt','?')}")
        else:
            print()

        # Process nodes
        stop = False
        new_this_page = 0
        for node in nodes:
            merged_at = _iso_to_dt(node.get("mergedAt"))
            if not merged_at:
                continue
            if merged_at < cutoff:
                print(f"  PR #{node['number']} merged {merged_at.strftime('%Y-%m-%d')} "
                      f"— before cutoff. Stopping.")
                stop = True
                break
            pr = _normalise_pr(node)
            all_prs.append(pr)
            new_this_page += 1

        elapsed = time.time() - start_time
        print(f"  +{new_this_page} PRs this page  |  total={len(all_prs)}  "
              f"| elapsed={elapsed:.1f}s")

        # Checkpoint every N pages.
        if page_num % CHECKPOINT_EVERY_PAGES == 0:
            next_cursor = page_info.get("endCursor")
            _save_checkpoint(all_prs, next_cursor, cutoff_iso)
            print(f"  [Checkpoint saved — {len(all_prs)} PRs]")

        if stop or not page_info.get("hasNextPage"):
            break

        cursor = page_info.get("endCursor")

    total_elapsed = time.time() - start_time
    print(f"\nFinished: {len(all_prs)} merged PRs fetched in {total_elapsed:.1f}s "
          f"using {page_num} GraphQL request(s).")
    return all_prs


# ── entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("=" * 55)
    print("Engineering Impact Dashboard — GitHub Data Fetcher")
    print(f"Repository : {OWNER}/{REPO}")
    print(f"Started at : {dt.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("Using      : GitHub GraphQL API (fast batch mode)")
    print("=" * 55)

    all_data: List[Dict] = []

    try:
        all_data = fetch_merged_prs(days=90)
    except KeyboardInterrupt:
        print(f"\n[Interrupted] {len(all_data)} PRs collected so far — saving…")
    except Exception as exc:
        print(f"\n[Error] {exc}")
        if all_data:
            print(f"Saving {len(all_data)} PRs collected before the error…")
        else:
            raise

    if all_data:
        print(f"\nSaving {len(all_data)} PRs to {OUTPUT_FILE} …")
        with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "repository":   f"{OWNER}/{REPO}",
                    "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
                    "window_days":  90,
                    "pull_requests": all_data,
                },
                f,
                indent=2,
            )
        print(f"Saved.\nNext step: python compute_impact.py")
        _clear_checkpoint()
    else:
        print("No data to save.")
