import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { aggregateWeeklyCounts } from '../utils/api'

function TimelineTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const prs     = payload.find((p) => p.dataKey === 'prs_merged')?.value ?? 0
  const reviews = payload.find((p) => p.dataKey === 'reviews')?.value ?? 0
  const total   = prs + reviews

  return (
    <div className="rounded-md border border-slate-700 bg-slate-900/95 px-3 py-2 text-sm text-slate-100 shadow-lg">
      <p className="font-semibold">Week of {label}</p>
      <div className="mt-1.5 space-y-0.5 text-xs">
        <p>
          <span className="text-emerald-400">■</span>{' '}
          PRs merged:{' '}
          <span className="font-semibold text-slate-100">{prs}</span>
          <span className="ml-1 text-slate-500">(code shipped)</span>
        </p>
        <p>
          <span className="text-sky-400">■</span>{' '}
          Reviews given:{' '}
          <span className="font-semibold text-slate-100">{reviews}</span>
          <span className="ml-1 text-slate-500">(collaboration)</span>
        </p>
        <p className="border-t border-slate-700 pt-1 text-slate-400">
          Total activity: <span className="font-semibold text-slate-200">{total}</span>
        </p>
      </div>
    </div>
  )
}

export default function ContributionTimeline({ engineers, dateRangeDays, selectedEngineer }) {
  const aggregated = aggregateWeeklyCounts(engineers, dateRangeDays, selectedEngineer)

  return (
    <div className="h-64 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Contribution timeline
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Weekly merged PRs and reviews over the selected window · hover the chart for details.
          </p>
        </div>
        {selectedEngineer && (
          <p className="text-sm text-emerald-300">
            Showing activity for {selectedEngineer.name}
          </p>
        )}
      </div>
      {aggregated.length === 0 ? (
        <p className="mt-6 text-sm text-slate-400">No activity in this window.</p>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={aggregated} margin={{ top: 10, right: 10, bottom: 10, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis
              dataKey="week_start"
              tick={{ fontSize: 12 }}
              stroke="#9ca3af"
            />
            <YAxis
              tickFormatter={(v) => `${v}`}
              stroke="#9ca3af"
              tick={{ fontSize: 12 }}
            />
            <Tooltip content={<TimelineTooltip />} />
            <Legend
              verticalAlign="top"
              height={24}
              formatter={(value) => (
                <span className="text-xs text-slate-300">{value}</span>
              )}
            />
            <Area
              type="monotone"
              dataKey="prs_merged"
              name="PRs merged"
              stroke="#22c55e"
              fill="#22c55e33"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="reviews"
              name="Reviews"
              stroke="#38bdf8"
              fill="#38bdf833"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}

