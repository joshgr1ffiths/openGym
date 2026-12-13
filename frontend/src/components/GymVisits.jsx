// Gym & Food: how often you go, and where (lib/gym-visits.js). Visits this week and the average
// over eight weeks, a bar per week, then this month and last month per gym.
import { todayISO, MONTHS_LONG } from '../lib/format.js'
import { gymsOf, gymLabel } from '../lib/gym-inventory.js'
import { visitsPerWeek, visitsInMonth, prevMonth, visitsOf } from '../lib/gym-visits.js'

const plural = (n, one) => n + ' ' + (n === 1 ? one : one + 's')
const monthName = ym => MONTHS_LONG[Number(ym.slice(5, 7)) - 1]

export default function GymVisitsCard({ S }) {
  if (!visitsOf(S).length) return null
  const today = todayISO()
  const weeks = visitsPerWeek(S, today, 8)
  const now = weeks[weeks.length - 1].total
  const done = weeks.slice(0, -1)
  const avg = done.reduce((a, w) => a + w.total, 0) / done.length
  const top = Math.max(1, ...weeks.map(w => w.total))
  const ym = today.slice(0, 7), last = prevMonth(ym)
  const thisM = visitsInMonth(S, ym), lastM = visitsInMonth(S, last)
  const gyms = gymsOf(S)
  return <div className="card cardio-week" data-gym-visits>
    <h2 style={{ margin: 0 }}>Gym visits</h2>
    <div className="cardio-num">{plural(now, 'visit')} this week</div>
    <div className="small muted">About {avg.toFixed(1).replace(/\.0$/, '')} a week over the last 7 weeks</div>
    <div aria-hidden="true" style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 56, margin: '12px 0 4px' }}>
      {weeks.map((w, i) => <div key={w.start} title={w.start + ': ' + w.total}
        style={{ flex: 1, borderRadius: 4, minHeight: 3, height: Math.round((w.total / top) * 100) + '%', background: i === weeks.length - 1 ? 'var(--acc)' : 'var(--line, rgba(127,127,127,.35))' }} />)}
    </div>
    {gyms.length > 0 && <table className="small" style={{ width: '100%', marginTop: 10, borderCollapse: 'collapse' }}>
      <thead><tr className="muted"><th style={{ textAlign: 'start', fontWeight: 500 }}>Gym</th><th style={{ textAlign: 'end', fontWeight: 500 }}>{monthName(ym)}</th><th style={{ textAlign: 'end', fontWeight: 500 }}>{monthName(last)}</th></tr></thead>
      <tbody>{gyms.map((g, i) => <tr key={g.id}>
        <td style={{ padding: '4px 0' }}>{gymLabel(g)}</td>
        <td style={{ textAlign: 'end', fontWeight: 600 }}>{thisM[i].n}</td>
        <td style={{ textAlign: 'end' }} className="muted">{lastM[i].n}</td>
      </tr>)}</tbody>
    </table>}
  </div>
}
