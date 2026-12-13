import { useEffect, useState } from 'react'
import CardHead from './CardHead.jsx'
import { healthInboxSheet } from './HealthInbox.jsx'

// Gym & Food: today's steps and active energy from Apple Health on Home, the numbers the iPhone
// Shortcut sends to the mailbox (combined/inbox-client.js keeps them as gf_health). Tapping it
// opens the Apple Health sheet (components/HealthInbox.jsx).
const read = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb } catch { return fb } }
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function HomeSteps() {
  const [h, setH] = useState(() => read('gf_health', null))
  const [goal, setGoal] = useState(() => read('gf_steps_goal', 10000))
  useEffect(() => {
    const on = () => { setH(read('gf_health', null)); setGoal(read('gf_steps_goal', 10000)) }
    window.addEventListener('gf-inbox', on)
    window.addEventListener('focus', on)
    return () => { window.removeEventListener('gf-inbox', on); window.removeEventListener('focus', on) }
  }, [])
  const today = iso(new Date())
  const steps = h?.steps?.[today]
  const kcal = h?.kcal?.[today]
  const set = !!h && Object.keys(h.steps || {}).length > 0
  const pct = steps ? Math.min(100, (steps / goal) * 100) : 0
  return <div className="card tap-host">
    <CardHead icon="heart" tint="var(--red)" eyebrow="Apple Health"
      title={set ? (steps != null ? `${steps.toLocaleString('en-GB')} steps` : 'No steps yet today') : 'Steps from Apple Health'}
      sub={set ? `${kcal != null ? Math.round(kcal).toLocaleString('en-GB') + ' active kcal · ' : ''}goal ${goal.toLocaleString('en-GB')}` : 'Set up the Shortcut once to see your steps here.'}
      open={{ onClick: healthInboxSheet }} />
    {set && <div style={{ height: 8, borderRadius: 99, background: 'color-mix(in srgb, var(--green) 18%, transparent)', overflow: 'hidden', marginTop: 10 }}>
      <i style={{ display: 'block', height: '100%', width: `${pct}%`, borderRadius: 99, background: 'var(--green)' }} />
    </div>}
  </div>
}
