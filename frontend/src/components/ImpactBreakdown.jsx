import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function buildData(engineers) {
  return engineers.map((eng) => ({
    name: eng.name,
    shipping: (eng.shipping_score ?? 0) * 100,
    collaboration: (eng.collaboration_score ?? 0) * 100,
    breadth: (eng.breadth_score ?? 0) * 100,
    consistency: (eng.consistency_score ?? 0) * 100,
  }))
}

const DESCRIPTIONS = {
  Shipping:      'PRs merged, weighted by complexity & discussion (40% of score)',
  Collaboration: 'Reviews given to peers & unique people reviewed (25% of score)',
  Breadth:       'Distinct top-level code directories touched (20% of score)',
  Consistency:   'Number of active weeks with PRs or reviews (15% of score)',
}

function BreakdownTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const total = payload.reduce((s, p) => s + (p.value || 0), 0)
  return (
    <div className="rounded-md border border-slate-700 bg-slate-900/95 px-3 py-2 text-sm text-slate-100 shadow-lg">
      <p className="font-semibold">{label}</p>
      <p className="mb-1 mt-0.5 text-xs text-slate-400">
        Total impact score: <span className="font-semibold text-emerald-300">{total.toFixed(0)}</span>
      </p>
      {payload.map((p) => (
        <div key={p.name} className="mt-1">
          <p className="text-slate-200">
            <span style={{ color: p.fill }}>■</span>{' '}
            {p.name}: <span className="font-semibold">{p.value.toFixed(0)}</span>
          </p>
          <p className="ml-4 text-[11px] text-slate-400">{DESCRIPTIONS[p.name]}</p>
        </div>
      ))}
    </div>
  )
}

export default function ImpactBreakdown({ engineers }) {
  if (!engineers.length) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <p className="text-sm text-slate-400">No engineer data available.</p>
      </div>
    )
  }

  const data = buildData(engineers)

  return (
    <div className="h-64 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Impact breakdown
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            How much Shipping, Collaboration, Breadth and Consistency contribute for each top engineer · hover a bar for details.
          </p>
        </div>
      </div>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, bottom: 10, left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12 }}
            stroke="#9ca3af"
          />
          <YAxis
            tickFormatter={(v) => `${v.toFixed(0)}`}
            stroke="#9ca3af"
            tick={{ fontSize: 12 }}
          />
          <Tooltip content={<BreakdownTooltip />} />
          <Legend
            verticalAlign="top"
            height={24}
            formatter={(value) => (
              <span className="text-xs text-slate-300">{value}</span>
            )}
          />
          <Bar dataKey="shipping" stackId="impact" fill="#22c55e" name="Shipping" />
          <Bar dataKey="collaboration" stackId="impact" fill="#38bdf8" name="Collaboration" />
          <Bar dataKey="breadth" stackId="impact" fill="#f97316" name="Breadth" />
          <Bar dataKey="consistency" stackId="impact" fill="#a855f7" name="Consistency" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

