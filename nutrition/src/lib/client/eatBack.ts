// Gym & Food: eat back a share of the day's exercise. The day's active energy from Apple Health
// (gf_health, sent by the iPhone Shortcut, see combined/inbox-client.js) raises that day's
// calorie target by the chosen percentage; the extra goes to carbs so the macros still add up.
// Trackers tend to overestimate active calories, so the usual advice is half, the default here.
//
// Only on this phone (localStorage gf_eatback). While it is on, the weekly check-in is paused:
// it estimates your burn from intake and the weight trend, so a target that moves every day
// would be counted twice. Turning eat-back off unpauses it again, if eat-back paused it.
import type { Targets } from './types'

export interface EatBack {
  on: boolean
  pct: number
  /** the check-in was running when eat-back paused it */
  pausedCheckIn?: boolean
}

const KEY = 'gf_eatback'
export const EAT_BACK_DEFAULT: EatBack = { on: false, pct: 50 }
export const EAT_BACK_STEPS = [25, 50, 75, 100]

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readEatBack(): EatBack {
  try {
    const v = JSON.parse(store()?.getItem(KEY) ?? 'null') as Partial<EatBack> | null
    if (!v || typeof v !== 'object') return { ...EAT_BACK_DEFAULT }
    const pct = typeof v.pct === 'number' && v.pct > 0 && v.pct <= 100 ? Math.round(v.pct) : EAT_BACK_DEFAULT.pct
    return { on: v.on === true, pct, ...(v.pausedCheckIn ? { pausedCheckIn: true } : {}) }
  } catch {
    return { ...EAT_BACK_DEFAULT }
  }
}

export function writeEatBack(next: EatBack): void {
  try {
    store()?.setItem(KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent('gf-eatback'))
  } catch {
    // private mode: nothing to keep
  }
}

/** The day's active energy from Apple Health, or null when none came in for it. */
export function activeKcal(date: string): number | null {
  try {
    const h = JSON.parse(store()?.getItem('gf_health') ?? 'null') as { kcal?: Record<string, number> } | null
    const n = h?.kcal?.[date]
    return typeof n === 'number' && n >= 0 ? n : null
  } catch {
    return null
  }
}

/** The calories added to that day's target (0 when off or nothing came in), rounded to 5. */
export function eatBackKcal(date: string, conf: EatBack = readEatBack(), active: number | null = activeKcal(date)): number {
  if (!conf.on || !active) return 0
  return Math.round((active * conf.pct) / 100 / 5) * 5
}

/** The day's targets with the eaten-back exercise added: energy, and the same calories as carbs. */
export function withEatBack<T extends Targets | null | undefined>(t: T, extra: number): T {
  if (!t || !extra || t.energy === undefined) return t
  const next: Targets = { ...t, energy: t.energy + extra }
  if (t.carbohydrate !== undefined) next.carbohydrate = Math.round(t.carbohydrate + extra / 4)
  return next as T
}
