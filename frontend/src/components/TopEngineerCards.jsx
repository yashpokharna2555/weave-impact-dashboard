function metricLabel(value, suffix = '') {
  if (value == null) return '–'
  return `${value}${suffix}`
}

export default function TopEngineerCards({ engineers, onSelectEngineer, dateRangeDays }) {
  if (!engineers.length) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <p className="text-sm text-slate-400">No engineer data available.</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Top 5 most impactful engineers
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Ranked by overall impact score over the last {dateRangeDays} days.
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {engineers.map((eng, index) => (
          <button
            key={eng.name}
            type="button"
            onClick={() => onSelectEngineer(eng)}
            className="group flex flex-col items-start rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-3 text-left shadow-sm transition hover:border-emerald-400/70 hover:bg-slate-900"
          >
            <div className="mb-1 flex w-full items-baseline justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                #{index + 1}
              </span>
              <span
                className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-300"
                title="Impact Score = 40% Shipping + 25% Collaboration + 20% Breadth + 15% Consistency (0–100)"
              >
                {metricLabel(eng.impact_score)}
              </span>
            </div>
            <p className="truncate text-base font-semibold text-slate-100">{eng.name}</p>
            <div className="mt-2 grid w-full grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-400">
              <div title="Number of pull requests merged in the selected window (Shipping metric)">
                <p className="text-slate-500">Merged PRs</p>
                <p className="font-semibold text-slate-100">
                  {metricLabel(eng.merged_prs)}
                </p>
              </div>
              <div title="Code reviews given to other engineers' pull requests (Collaboration metric)">
                <p className="text-slate-500">Reviews</p>
                <p className="font-semibold text-slate-100">
                  {metricLabel(eng.review_count)}
                </p>
              </div>
              <div title="Distinct top-level repository directories touched (Breadth metric)">
                <p className="text-slate-500">Code areas</p>
                <p className="font-semibold text-slate-100">
                  {metricLabel(eng.directories)}
                </p>
              </div>
              <div title="Weeks in the window with at least one PR merged or review given (Consistency metric)">
                <p className="text-slate-500">Active weeks</p>
                <p className="font-semibold text-slate-100">
                  {metricLabel(eng.active_weeks)}
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

