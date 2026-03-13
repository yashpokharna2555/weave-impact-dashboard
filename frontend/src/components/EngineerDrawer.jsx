export default function EngineerDrawer({ engineer, onClose }) {
  if (!engineer) return null

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-950/95 p-4 shadow-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Engineer detail
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-50">
              {engineer.name}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Impact score {engineer.impact_score}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:border-emerald-400"
          >
            Close
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs">
          <div>
            <p className="text-slate-500">Merged PRs</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-50">
              {engineer.merged_prs ?? '–'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Reviews given</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-50">
              {engineer.review_count ?? '–'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Unique people reviewed</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-50">
              {engineer.unique_people_reviewed ?? '–'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Code areas touched</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-50">
              {engineer.directories ?? '–'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Active weeks</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-50">
              {engineer.active_weeks ?? '–'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Discussion richness</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-50">
              {engineer.discussion_richness ?? '–'}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3 overflow-y-auto text-xs text-slate-300">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Impact components
            </h3>
            <dl className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <dt className="text-slate-400">Shipping</dt>
                <dd className="font-semibold text-emerald-300">
                  {(engineer.shipping_score * 100).toFixed(0)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Collaboration</dt>
                <dd className="font-semibold text-sky-300">
                  {(engineer.collaboration_score * 100).toFixed(0)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Breadth</dt>
                <dd className="font-semibold text-orange-300">
                  {(engineer.breadth_score * 100).toFixed(0)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Consistency</dt>
                <dd className="font-semibold text-violet-300">
                  {(engineer.consistency_score * 100).toFixed(0)}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Code areas
            </h3>
            <ul className="mt-2 space-y-1">
              {(engineer.directories_touched || []).map((d) => (
                <li
                  key={d.name}
                  className="flex items-center justify-between rounded border border-slate-800 bg-slate-900/60 px-2 py-1"
                >
                  <span className="truncate text-slate-200">{d.name}</span>
                  <span className="text-[10px] text-slate-400">
                    {d.pr_count} PRs
                  </span>
                </li>
              ))}
              {(!engineer.directories_touched ||
                engineer.directories_touched.length === 0) && (
                <li className="text-slate-500">No directory data available.</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

