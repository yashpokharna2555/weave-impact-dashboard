import { useRef, useState } from 'react'

const TOP_ENGINEERS = 10
const TOP_DIRS = 8

function buildHeatmapData(engineers) {
  const top = engineers.slice(0, TOP_ENGINEERS)

  const dirTotals = new Map()
  top.forEach((eng) => {
    ;(eng.directories_touched || []).forEach((d) => {
      const key = d.name || 'root'
      dirTotals.set(key, (dirTotals.get(key) || 0) + (d.pr_count || 0))
    })
  })

  const dirs = Array.from(dirTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_DIRS)
    .map(([name]) => name)

  const colMax = {}
  dirs.forEach((dir) => {
    colMax[dir] = Math.max(
      ...top.map(
        (eng) =>
          (eng.directories_touched || []).find((d) => d.name === dir)
            ?.pr_count ?? 0,
      ),
      1,
    )
  })

  const rows = top.map((eng) => {
    const lookup = new Map(
      (eng.directories_touched || []).map((d) => [d.name, d.pr_count || 0]),
    )
    return {
      name: eng.name,
      impact: eng.impact_score,
      cells: dirs.map((dir) => ({
        dir,
        value: lookup.get(dir) || 0,
        intensity: (lookup.get(dir) || 0) / colMax[dir],
      })),
    }
  })

  return { dirs, rows }
}

function cellBg(intensity) {
  if (intensity === 0) return 'rgba(30,41,59,0.6)'
  return `rgba(34,197,94,${0.12 + intensity * 0.78})`
}

function cellText(intensity) {
  return intensity > 0.5 ? '#052e16' : '#d1fae5'
}

export default function RepoTreemap({ engineers, onSelectEngineer }) {
  const [tooltip, setTooltip] = useState(null)
  const hideTimer = useRef(null)

  if (!engineers.length) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <p className="text-sm text-slate-400">No engineer data available.</p>
      </div>
    )
  }

  const { dirs, rows } = buildHeatmapData(engineers)

  function showTooltip(e, data) {
    clearTimeout(hideTimer.current)
    const rect = e.currentTarget.getBoundingClientRect()
    setTooltip({
      ...data,
      // viewport-relative coordinates — works regardless of parent CSS
      vx: rect.left + rect.width / 2,
      vy: rect.top,
    })
  }

  function hideTooltip() {
    hideTimer.current = setTimeout(() => setTooltip(null), 80)
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3">
        <h2 className="text-base font-semibold text-slate-100">
          Repository ownership heatmap
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Top 10 engineers × top 8 code areas · hover a cell for details · click
          a row to open engineer profile.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="w-28 pb-2 pr-2 text-left font-medium text-slate-400">
                Engineer
              </th>
              {dirs.map((dir) => (
                <th
                  key={dir}
                  className="pb-2 text-center font-medium text-slate-400"
                  style={{ minWidth: 64 }}
                >
                  <span className="inline-block max-w-[60px] truncate align-bottom">
                    {dir}
                  </span>
                </th>
              ))}
              <th className="pb-2 pl-2 text-right font-medium text-slate-400">
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr
                key={row.name}
                className="group cursor-pointer transition-colors hover:bg-slate-800/40"
                onClick={() => {
                  const eng = engineers.find((e) => e.name === row.name)
                  if (eng) onSelectEngineer(eng)
                }}
              >
                <td className="py-1 pr-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-semibold text-slate-500">
                      #{ri + 1}
                    </span>
                    <span
                      className="max-w-[84px] truncate font-medium text-slate-200 group-hover:text-emerald-300"
                      title={row.name}
                    >
                      {row.name}
                    </span>
                  </div>
                </td>

                {row.cells.map(({ dir, value, intensity }) => (
                  <td key={dir} className="px-0.5 py-1">
                    <div
                      className="flex h-7 cursor-default items-center justify-center rounded transition-opacity hover:opacity-90"
                      style={{
                        background: cellBg(intensity),
                        color: cellText(intensity),
                        fontWeight: intensity > 0.6 ? 600 : 400,
                      }}
                      onMouseEnter={(e) =>
                        showTooltip(e, { engineer: row.name, dir, value, intensity })
                      }
                      onMouseLeave={hideTooltip}
                    >
                      {value > 0 ? value : ''}
                    </div>
                  </td>
                ))}

                <td className="py-1 pl-2 text-right">
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    {row.impact}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="mt-3 flex items-center gap-2">
        <span className="text-[10px] text-slate-500">Less active</span>
        {[0.1, 0.3, 0.55, 0.75, 1].map((v) => (
          <div
            key={v}
            className="h-3 w-5 rounded-sm"
            style={{ background: cellBg(v) }}
          />
        ))}
        <span className="text-[10px] text-slate-500">More active</span>
      </div>

      {/* Tooltip — fixed position uses viewport coords, works everywhere */}
      {tooltip && (
        <div
          className="pointer-events-none fixed z-[9999] rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-100 shadow-xl"
          style={{
            left: tooltip.vx,
            top: tooltip.vy - 8,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <p className="font-semibold text-slate-50">{tooltip.engineer}</p>
          <p className="mt-0.5 text-slate-400">
            Directory:{' '}
            <span className="font-medium text-slate-200">{tooltip.dir}</span>
          </p>
          {tooltip.value > 0 ? (
            <>
              <p className="mt-1 text-slate-300">
                PR-files in this area:{' '}
                <span className="font-bold text-emerald-400">{tooltip.value}</span>
              </p>
              <p className="text-slate-400">
                Relative activity:{' '}
                <span className="text-slate-200">
                  {(tooltip.intensity * 100).toFixed(0)}%
                  {tooltip.intensity >= 0.99 && (
                    <span className="ml-1 text-emerald-400">★ top</span>
                  )}
                </span>
              </p>
            </>
          ) : (
            <p className="mt-1 text-slate-500">No activity in this area</p>
          )}
        </div>
      )}
    </div>
  )
}
