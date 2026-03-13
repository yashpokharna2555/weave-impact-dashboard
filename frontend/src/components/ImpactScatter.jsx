import {
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

/**
 * Converts an array of numbers into percentile ranks [0, 1].
 * The lowest value gets 0, the highest gets 1.
 * This guarantees points always spread evenly across the chart
 * regardless of how skewed the raw data distribution is.
 */
function percentileRanks(values) {
  const n = values.length
  if (n <= 1) return values.map(() => 0.5)
  const order = values
    .map((v, i) => ({ v, i }))
    .sort((a, b) => a.v - b.v)
  const ranks = new Array(n)
  order.forEach(({ i }, rank) => {
    ranks[i] = rank / (n - 1)
  })
  return ranks
}

function buildScatterData(engineers) {
  const shippingRanks = percentileRanks(engineers.map((e) => e.shipping_score ?? 0))
  const collabRanks   = percentileRanks(engineers.map((e) => e.collaboration_score ?? 0))

  return engineers.map((eng, i) => ({
    name:         eng.name,
    shipping:     shippingRanks[i],
    collaboration: collabRanks[i],
    breadthSize:  (eng.directories ?? 0) || 1,
    impact:       eng.impact_score ?? 0,
    merged_prs:   eng.merged_prs ?? 0,
    review_count: eng.review_count ?? 0,
  }))
}

function ImpactTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-md border border-slate-700 bg-slate-900/95 px-3 py-2 text-sm text-slate-100 shadow-lg">
      <p className="font-semibold">{d.name}</p>
      <p className="mt-1 text-xs text-emerald-300">
        Impact score: {d.impact}
      </p>
      <div className="mt-1.5 space-y-0.5 text-xs">
        <p className="text-slate-300">
          Shipping rank:{' '}
          <span className="font-semibold text-slate-100">
            {(d.shipping * 100).toFixed(0)}th percentile
          </span>
          <span className="ml-1 text-slate-500">({d.merged_prs} PRs merged)</span>
        </p>
        <p className="text-slate-300">
          Collaboration rank:{' '}
          <span className="font-semibold text-slate-100">
            {(d.collaboration * 100).toFixed(0)}th percentile
          </span>
          <span className="ml-1 text-slate-500">({d.review_count} reviews given)</span>
        </p>
        <p className="text-slate-300">
          Dot size = code areas touched:{' '}
          <span className="font-semibold text-slate-100">{d.breadthSize}</span>
        </p>
      </div>
      <p className="mt-1.5 text-[10px] text-slate-500">
        Percentile = relative rank among all engineers in the window
      </p>
    </div>
  )
}

export default function ImpactScatter({ engineers, topEngineers, onSelectEngineer }) {
  if (!engineers.length) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <p className="text-sm text-slate-400">No engineer data available.</p>
      </div>
    )
  }

  const data = buildScatterData(engineers)
  const topNames = new Set((topEngineers || []).map((e) => e.name))

  // Scores are 0–1 normalised; use fixed ticks 0, 0.2, 0.4, 0.6, 0.8, 1.0
  const TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1.0]

  return (
    <div className="h-72 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Impact distribution
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Shipping rank vs. collaboration rank among all engineers · hover a dot for details.
          </p>
        </div>
      </div>

      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
          <XAxis
            type="number"
            dataKey="shipping"
            name="Shipping rank"
            domain={[0, 1]}
            ticks={TICKS}
            tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
            stroke="#9ca3af"
            tick={{ fontSize: 12 }}
          />
          <YAxis
            type="number"
            dataKey="collaboration"
            name="Collaboration rank"
            domain={[0, 1]}
            ticks={TICKS}
            tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
            stroke="#9ca3af"
            tick={{ fontSize: 12 }}
          />
          <Tooltip content={<ImpactTooltip />} cursor={{ stroke: '#4b5563' }} />
          <Legend
            verticalAlign="top"
            height={24}
            formatter={(value) => (
              <span className="text-xs text-slate-300">{value}</span>
            )}
          />
          <Scatter
            name="Engineers"
            data={data}
            fill="#38bdf8"
            shape="circle"
            onClick={(p) => {
              const eng = engineers.find((e) => e.name === p.name)
              if (eng) onSelectEngineer(eng)
            }}
          >
            {data.map((entry, index) => {
              const isTop = topNames.has(entry.name)
              const baseRadius = 4 + Math.min(entry.breadthSize, 12)
              return (
                <circle
                  key={entry.name}
                  cx={0}
                  cy={0}
                  r={baseRadius}
                  fill={isTop ? '#22c55e' : '#38bdf8'}
                  fillOpacity={isTop ? 0.95 : 0.7}
                  stroke={isTop ? '#a7f3d0' : '#0ea5e9'}
                  strokeWidth={isTop ? 2 : 1}
                />
              )
            })}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

