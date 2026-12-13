// Gym & Food: Hevy workouts pasted as shared text (Hevy → workout → Share → Copy text), turned into
// the CSV Hevy exports, so the existing importer (lib/import-csv.js) matches the exercises, skips
// days already logged and shows its summary. One paste can hold several workouts.
//
//   Thursdays                                  ← title
//   Wednesday, Dec 9, 2026 at 13:09            ← when it started
//   (optional description lines)
//   Leg Press (Machine)                        ← exercise
//   "Starting resistance is 6.8kg"             ← exercise note
//   Set 1: 75 kg x 10 [Warmup]                 ← weight × reps, with Warmup / Failure / Drop
//   Set 1: 34 floors - 10min 0s                ← cardio: an amount and a time
//   @hevyapp / https://hevy.com/workout/…      ← end of the workout
//
// The shared text has no end time, so the length is estimated: about 2.5 minutes a strength set,
// plus the time on each cardio set, never under 20 minutes.

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }
const WHEN = /^(?:[A-Za-z]+,\s*)?([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:,?\s*(?:at\s+)?(\d{1,2}):(\d{2})\s*([AaPp][Mm])?)?\s*$/
const SET = /^Set\s+\d+\s*:\s*(.+)$/i
const LB = 0.45359237

const pad = n => String(n).padStart(2, '0')
function whenOf(line) {
  const m = line.trim().match(WHEN)
  const mon = m && MONTHS[m[1].toLowerCase()]
  if (!mon) return null
  let h = m[4] != null ? +m[4] : 12, min = m[5] != null ? +m[5] : 0
  if (m[6]) { const pm = /p/i.test(m[6]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0 }
  return new Date(+m[3], mon - 1, +m[2], h, min)
}
const stamp = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`

/** "10min 0s", "1h 5min", "45s", "5:30" → seconds, or null. */
function secondsOf(s) {
  const v = String(s).trim()
  let m = v.match(/^(\d+):(\d{2})(?::(\d{2}))?$/)
  if (m) return m[3] != null ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]
  let total = 0, any = false
  for (const [, n, u] of v.matchAll(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|min|m|s|sec)\b/gi)) {
    any = true
    total += +n * (/^h/i.test(u) ? 3600 : /^m/i.test(u) ? 60 : 1)
  }
  return any ? Math.round(total) : null
}

/** One set line's text (after "Set 1:") → { type, kg, reps, km, sec, extra } or null. */
export function parseSet(text) {
  let v = text.trim(), type = 'normal'
  const tag = v.match(/\[(warm\s*-?up|failure|drop\s*set|drop)\]/i)
  if (tag) { type = /warm/i.test(tag[1]) ? 'warmup' : /fail/i.test(tag[1]) ? 'failure' : 'dropset'; v = v.replace(tag[0], '').trim() }
  const rpe = v.match(/@\s*(\d+(?:\.\d+)?)\s*rpe/i)
  if (rpe) v = v.replace(rpe[0], '').trim()
  const out = { type, kg: null, reps: null, km: null, sec: null, extra: '', rpe: rpe ? +rpe[1] : null }
  // weight × reps: "75 kg x 10", "+10 kg x 8", "100 lbs x 5"
  let m = v.match(/^([+-]?\d+(?:\.\d+)?)\s*(kg|kgs|lb|lbs)\s*[x×]\s*(\d+)/i)
  if (m) { out.kg = Math.round(+m[1] * (/^lb/i.test(m[2]) ? LB : 1) * 100) / 100; out.reps = +m[3]; return out }
  m = v.match(/^(\d+)\s*reps?$/i)
  if (m) { out.reps = +m[1]; return out }
  // cardio and timed: "34 floors - 10min 0s", "1.2 km - 5min 30s", "2 mi - 20min", "45s"
  const [left, right] = v.split(/\s+-\s+/)
  const time = secondsOf(right ?? left)
  if (time != null) out.sec = time
  const amt = right != null ? left : null
  if (amt) {
    const d = amt.match(/^(\d+(?:\.\d+)?)\s*(km|mi|m)\b/i)
    if (d) out.km = Math.round(+d[1] * (d[2].toLowerCase() === 'mi' ? 1.609344 : d[2].toLowerCase() === 'm' ? 0.001 : 1) * 1000) / 1000
    else out.extra = amt.trim()
  }
  return out.sec != null || out.km != null ? out : null
}

/** The pasted text → workouts: [{ title, start: Date, description, exercises: [{ name, note, sets }] }]. */
export function parseHevyText(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trim())
  const starts = []
  lines.forEach((l, i) => { if (whenOf(l)) starts.push(i) })
  const workouts = []
  starts.forEach((at, k) => {
    let ti = at - 1
    while (ti >= 0 && !lines[ti]) ti--
    const title = ti >= 0 && !starts.includes(ti) && !/^@hevyapp$|^https?:\/\//i.test(lines[ti]) ? lines[ti] : 'Workout'
    let endAt = k + 1 < starts.length ? starts[k + 1] - 1 : lines.length
    // the next workout's title belongs to it
    if (k + 1 < starts.length) { let j = starts[k + 1] - 1; while (j > at && !lines[j]) j--; endAt = j }
    const body = lines.slice(at + 1, endAt).filter(l => !/^@hevyapp$/i.test(l) && !/^https?:\/\/(www\.)?hevy\.com\//i.test(l))
    const w = { title, start: whenOf(lines[at]), description: '', exercises: [] }
    // blocks split by blank lines; a block with set lines is an exercise, one before any is the description
    const blocks = []
    let cur = []
    for (const l of body) { if (!l) { if (cur.length) blocks.push(cur); cur = [] } else cur.push(l) }
    if (cur.length) blocks.push(cur)
    const desc = []
    for (const b of blocks) {
      const firstSet = b.findIndex(l => SET.test(l))
      if (firstSet < 1) { if (!w.exercises.length) desc.push(...b); continue }
      const name = b[0]
      const note = b.slice(1, firstSet).map(l => l.replace(/^["“”]+|["“”]+$/g, '')).join('\n')
      const sets = b.slice(firstSet).map(l => l.match(SET)).filter(Boolean).map(m => parseSet(m[1])).filter(Boolean)
      if (sets.length) w.exercises.push({ name, note, sets })
    }
    w.description = desc.join('\n')
    if (w.start && w.exercises.length) workouts.push(w)
  })
  return workouts
}

const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'

/** Estimated length in minutes (the shared text has no end time). */
export function estimateMinutes(w) {
  let sec = 0
  for (const e of w.exercises) for (const s of e.sets) sec += s.reps != null && s.sec == null ? 150 : (s.sec || 0) + 30
  return Math.max(20, Math.round(sec / 60))
}

/** Hevy's CSV export, the columns the importer reads, for the workouts parsed from the text. */
export function hevyTextToCSV(workouts) {
  const rows = ['title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe']
  for (const w of workouts) {
    const end = new Date(w.start.getTime() + estimateMinutes(w) * 60000)
    for (const e of w.exercises) {
      const extras = e.sets.map(s => s.extra).filter(Boolean)
      const note = [e.note, extras.length ? extras.join(', ') : ''].filter(Boolean).join('\n').replace(/\n/g, '\\n')
      e.sets.forEach((s, i) => rows.push([
        q(w.title), q(stamp(w.start)), q(stamp(end)), q(w.description.replace(/\n/g, '\\n')), q(e.name), '', q(note), i, s.type,
        s.kg ?? '', s.reps ?? '', s.km ?? '', s.sec ?? '', s.rpe ?? '',
      ].join(',')))
    }
  }
  return rows.join('\n')
}
