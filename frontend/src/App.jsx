import { useEffect, useMemo, useState } from 'react'
import { loadImpactData, computeWindowedEngineers } from './utils/api'
import TopEngineerCards from './components/TopEngineerCards'
import ImpactScatter from './components/ImpactScatter'
import ImpactBreakdown from './components/ImpactBreakdown'
import ContributionTimeline from './components/ContributionTimeline'
import RepoTreemap from './components/RepoTreemap'
import EngineerDrawer from './components/EngineerDrawer'

const DATE_RANGES = [
  { label: 'Last 30 days', value: 30 },
  { label: 'Last 60 days', value: 60 },
  { label: 'Last 90 days', value: 90 },
]

function App() {
  const [impactData, setImpactData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedEngineer, setSelectedEngineer] = useState(null)
  const [dateRangeDays, setDateRangeDays] = useState(90)

  useEffect(() => {
    loadImpactData()
      .then((data) => {
        setImpactData(data)
        setLoading(false)
      })
      .catch((err) => {
        console.error(err)
        setError('Unable to load impact data. Run the Python scripts to generate impact_data.json.')
        setLoading(false)
      })
  }, [])

  const engineers = impactData?.engineers ?? []

  const windowedEngineers = useMemo(
    () => computeWindowedEngineers(engineers, dateRangeDays),
    [engineers, dateRangeDays],
  )

  const topEngineers = useMemo(
    () => windowedEngineers.slice(0, 5),
    [windowedEngineers],
  )

  const methodology = impactData?.methodology

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <div className="flex min-h-screen flex-col px-4 py-4 lg:px-6">
        <header className="mb-4 flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Engineering Impact Dashboard – PostHog
            </h1>
            <p className="mt-1 text-base text-slate-400">
              Impact combines shipped work, collaboration, breadth of ownership, and consistency over the last 90 days.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-base text-slate-100 shadow-sm focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
              value={dateRangeDays}
              onChange={(e) => setDateRangeDays(Number(e.target.value))}
            >
              {DATE_RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-base text-slate-100 shadow-sm hover:border-emerald-400 hover:text-emerald-300"
            >
              Refresh data
            </button>
          </div>
        </header>

        {loading && (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-sm text-slate-400">Loading impact data…</p>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-1 items-center justify-center">
            <p className="max-w-lg rounded-md border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
              {error}
            </p>
          </div>
        )}

        {!loading && !error && (
          <>
            <main className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <section className="lg:col-span-12">
                <TopEngineerCards
                  engineers={topEngineers}
                  onSelectEngineer={setSelectedEngineer}
                  dateRangeDays={dateRangeDays}
                />
              </section>

              <section className="flex flex-col gap-4 lg:col-span-7">
                <ImpactScatter
                  engineers={windowedEngineers}
                  topEngineers={topEngineers}
                  onSelectEngineer={setSelectedEngineer}
                />
                <ContributionTimeline
                  engineers={windowedEngineers}
                  dateRangeDays={dateRangeDays}
                  selectedEngineer={selectedEngineer}
                />
              </section>

              <section className="flex flex-col gap-4 lg:col-span-5">
                <ImpactBreakdown engineers={topEngineers} />
                <RepoTreemap engineers={windowedEngineers} onSelectEngineer={setSelectedEngineer} />
              </section>

              {methodology && (
                <section className="lg:col-span-12">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    <h2 className="text-base font-semibold text-slate-100">
                      Methodology
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Impact Score = 40% Shipping · 25% Collaboration · 20% Breadth · 15% Consistency.
                      Scores are recomputed from weekly activity for the selected date window.
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm text-slate-400 sm:grid-cols-4">
                      <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-3">
                        <dt className="font-medium text-slate-200">Shipping (40%)</dt>
                        <dd className="mt-1">Merged PRs weighted by complexity and discussion richness.</dd>
                      </div>
                      <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-3">
                        <dt className="font-medium text-slate-200">Collaboration (25%)</dt>
                        <dd className="mt-1">Reviews given and unique engineers reviewed.</dd>
                      </div>
                      <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-3">
                        <dt className="font-medium text-slate-200">Breadth (20%)</dt>
                        <dd className="mt-1">Distinct top-level directories touched.</dd>
                      </div>
                      <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-3">
                        <dt className="font-medium text-slate-200">Consistency (15%)</dt>
                        <dd className="mt-1">Number of active weeks with PRs or reviews.</dd>
                      </div>
                    </dl>
                  </div>
                </section>
              )}
            </main>

            <EngineerDrawer
              engineer={selectedEngineer}
              onClose={() => setSelectedEngineer(null)}
            />
          </>
        )}
      </div>
    </div>
  )
}

export default App
