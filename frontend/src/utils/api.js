/**
 * Re-ranks engineers by recomputing impact scores from weekly_activity
 * within the selected date window. Returns the full list sorted by score.
 */
export function computeWindowedEngineers(allEngineers, rangeDays) {
  if (!allEngineers.length) return allEngineers

  // Find global max week date across all engineers
  const allWeeks = []
  allEngineers.forEach((eng) => {
    ;(eng.weekly_activity || []).forEach((w) => allWeeks.push(new Date(w.week_start)))
  })
  if (!allWeeks.length) return allEngineers

  const maxDate = new Date(Math.max(...allWeeks.map((d) => d.getTime())))
  const minDate = new Date(maxDate)
  minDate.setDate(minDate.getDate() - rangeDays)

  // Aggregate windowed metrics per engineer
  const windowed = allEngineers.map((eng) => {
    const weeks = (eng.weekly_activity || []).filter((w) => {
      const d = new Date(w.week_start)
      return d >= minDate && d <= maxDate
    })
    const merged_prs = weeks.reduce((s, w) => s + (w.prs_merged || 0), 0)
    const review_count = weeks.reduce((s, w) => s + (w.reviews || 0), 0)
    const active_weeks = weeks.filter(
      (w) => (w.prs_merged || 0) + (w.reviews || 0) > 0,
    ).length
    return { ...eng, merged_prs, review_count, active_weeks }
  })

  // Normalize within this window and compute a windowed impact score
  const maxPrs = Math.max(...windowed.map((e) => e.merged_prs), 1)
  const maxReviews = Math.max(...windowed.map((e) => e.review_count), 1)
  const maxWeeks = Math.max(...windowed.map((e) => e.active_weeks), 1)
  const maxDirs = Math.max(...windowed.map((e) => e.directories || 0), 1)

  return windowed
    .map((eng) => {
      const shipping_score = eng.merged_prs / maxPrs
      const collaboration_score = eng.review_count / maxReviews
      const breadth_score = (eng.directories || 0) / maxDirs
      const consistency_score = eng.active_weeks / maxWeeks
      const impact_score =
        Math.round(
          (shipping_score * 0.4 +
            collaboration_score * 0.25 +
            breadth_score * 0.2 +
            consistency_score * 0.15) *
            1000,
        ) / 10
      return {
        ...eng,
        impact_score,
        shipping_score,
        collaboration_score,
        breadth_score,
        consistency_score,
      }
    })
    .sort((a, b) => b.impact_score - a.impact_score)
}

export async function loadImpactData() {
  const response = await fetch('/impact_data.json', {
    headers: {
      Accept: 'application/json',
    },
  })

  if (!response.ok) {
    throw new Error(`Failed to load impact_data.json (${response.status})`)
  }

  return response.json()
}

export function getWeeklyWindowBounds(engineers, rangeDays) {
  const allWeeks = []
  engineers.forEach((eng) => {
    ;(eng.weekly_activity || []).forEach((w) => {
      allWeeks.push(new Date(w.week_start))
    })
  })

  if (!allWeeks.length) {
    return null
  }

  const maxDate = new Date(Math.max(...allWeeks.map((d) => d.getTime())))
  const minDate = new Date(maxDate)
  minDate.setDate(minDate.getDate() - rangeDays)

  return { minDate, maxDate }
}

export function aggregateWeeklyCounts(engineers, rangeDays, selectedEngineer) {
  const targetEngineers = selectedEngineer
    ? engineers.filter((e) => e.name === selectedEngineer.name)
    : engineers

  const bounds = getWeeklyWindowBounds(targetEngineers, rangeDays)
  if (!bounds) return []

  const { minDate, maxDate } = bounds
  const buckets = new Map()

  targetEngineers.forEach((eng) => {
    ;(eng.weekly_activity || []).forEach((w) => {
      const d = new Date(w.week_start)
      if (d < minDate || d > maxDate) return
      const key = d.toISOString().slice(0, 10)
      const existing = buckets.get(key) || { week_start: key, prs_merged: 0, reviews: 0 }
      existing.prs_merged += w.prs_merged || 0
      existing.reviews += w.reviews || 0
      buckets.set(key, existing)
    })
  })

  return Array.from(buckets.values()).sort((a, b) =>
    a.week_start.localeCompare(b.week_start),
  )
}

