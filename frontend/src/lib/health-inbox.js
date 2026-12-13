// Gym & Food: what the iPhone sent through the mailbox (combined/inbox-client.js collects it), taken
// into the gym log. Workouts become activities by the same rules as the native app's Apple Health
// read (lib/activities.js): the same sport starting within five minutes once (Zepp and Strava both
// saving one run), nothing over a workout logged here, no walks, strength or gym cardio. Weigh-ins
// join their day, one per reading (the same upload twice changes nothing).
import { mergeHealthActivities, hkSportName, sportOfName } from './activities.js'
import { addWeighIn, hashId } from './weigh-ins.js'

const QUEUE = 'gf_inbox_gym'

/** A workout type as Shortcuts names it ("Running", "Outdoor Walk", "Traditional Strength Training") → sport. */
export function sportOfType(type) {
  const s = String(type || '').trim()
  if (/walk/i.test(s)) return 'walk'
  if (/strength|weight ?lifting|functional|core training/i.test(s)) return 'strength'
  if (/stair|elliptical|high intensity|hiit|cross ?training|mixed cardio|jump rope|step training|indoor (cycl|run)|treadmill|spin/i.test(s)) return 'gym'
  const hk = hkSportName(s.replace(/\s+/g, ''))
  if (hk !== 'other') return hk
  return sportOfName(s) || 'other'
}

const hhmm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }

/** One queued upload into S (mutated). Returns { activities, weights } added. */
export function applyUpload(S, up, now = Date.now()) {
  const records = (up.workouts || []).map(w => ({
    id: `sc|${w.start}|${w.type}`, sport: sportOfType(w.type), start: w.start, end: w.end,
    title: w.type || '', km: w.km || 0, origin: w.source || '',
  }))
  const acts = records.length ? mergeHealthActivities(S, records, { src: 'ah', now }).length : 0
  let weights = 0
  for (const x of up.weights || []) {
    if (addWeighIn(S, { d: x.d, at: hhmm(x.at), w: x.w, t: x.at, src: 'health', id: 'sc' + hashId(`${x.at}|${x.w}`) })) weights++
  }
  return { activities: acts, weights }
}

/** Takes in every queued upload (store: the app's useStore). Returns what was added. */
export function drainInbox(store) {
  let q = []
  try { q = JSON.parse(localStorage.getItem(QUEUE) || '[]') } catch { q = [] }
  if (!Array.isArray(q) || !q.length) return null
  const total = { activities: 0, weights: 0 }
  store.getState().update(s => {
    for (const up of q) { const r = applyUpload(s, up); total.activities += r.activities; total.weights += r.weights }
  })
  try { localStorage.setItem(QUEUE, '[]') } catch { /* blocked */ }
  return total
}
