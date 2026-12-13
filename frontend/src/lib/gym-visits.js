// Gym & Food (combined build): which gym each visit was at, and how often you go.
//
// A gym is an equipment profile (lib/gym-inventory.js) and every saved workout keeps the one it
// was done at (`w.gym = { id, name }`, lib/finish-workout.js). A visit is a day at a gym: two
// workouts the same day at the same gym are one visit. Workouts with no gym (from before any gym
// existed) still count towards the visits per week, under no gym.
import { isoOf, startOfWeek, weekStartOf } from './format.js'
import { gymsOf } from './gym-inventory.js'
import { workoutDay } from './history.js'

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)
const gymIdOf = w => (isMap(w?.gym) && w.gym.id != null ? w.gym.id : null)

/** Every visit, oldest first: { d, gym } with gym an id or null. */
export function visitsOf(S) {
  const seen = new Set(), out = []
  for (const w of Array.isArray(S?.workouts) ? S.workouts : []) {
    const d = workoutDay(w)
    if (!d) continue
    const gym = gymIdOf(w)
    const k = d + '|' + gym
    if (seen.has(k)) continue
    seen.add(k)
    out.push({ d, gym })
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))
}

/**
 * The gym you usually go to on the weekday of `iso`: the one with the most visits on that weekday
 * over the last 12 weeks, the latest visit breaking a tie. With no visit on that weekday, the gym
 * of your latest visit anywhere. Null with no gyms or no visits at a gym.
 */
export function usualGymFor(S, iso) {
  const ids = new Set(gymsOf(S).map(g => g.id))
  if (!ids.size) return null
  const day = new Date(iso + 'T12:00:00')
  const since = isoOf(new Date(day.getTime() - 84 * 864e5))
  const visits = visitsOf(S).filter(v => v.gym != null && ids.has(v.gym) && v.d < iso)
  const same = visits.filter(v => v.d >= since && new Date(v.d + 'T12:00:00').getDay() === day.getDay())
  if (same.length) {
    const tally = new Map()
    same.forEach((v, i) => tally.set(v.gym, { n: (tally.get(v.gym)?.n || 0) + 1, last: i }))
    return [...tally].sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last)[0][0]
  }
  return visits.length ? visits[visits.length - 1].gym : null
}

/**
 * Visits per week for the last `n` weeks (oldest first, this week last), split by gym:
 * [{ start: 'YYYY-MM-DD', total, by: { [gymId]: n } }].
 */
export function visitsPerWeek(S, today, n = 8) {
  const ws = weekStartOf(S)
  const first = startOfWeek(today, ws)
  const weeks = Array.from({ length: n }, (_, i) => {
    const d = new Date(first.getTime() - (n - 1 - i) * 7 * 864e5)
    return { start: isoOf(d), total: 0, by: {} }
  })
  for (const v of visitsOf(S)) {
    const k = isoOf(startOfWeek(v.d, ws))
    const w = weeks.find(x => x.start === k)
    if (!w) continue
    w.total++
    if (v.gym != null) w.by[v.gym] = (w.by[v.gym] || 0) + 1
  }
  return weeks
}

/** Visits in the month `ym` ('YYYY-MM') per gym, for every gym (0 when none): [{ id, name, n }]. */
export function visitsInMonth(S, ym) {
  const counts = {}
  for (const v of visitsOf(S)) if (v.d.slice(0, 7) === ym && v.gym != null) counts[v.gym] = (counts[v.gym] || 0) + 1
  return gymsOf(S).map(g => ({ id: g.id, name: String(g.name || '').trim(), n: counts[g.id] || 0 }))
}

/** The month before `ym`, as 'YYYY-MM'. */
export function prevMonth(ym) {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}
