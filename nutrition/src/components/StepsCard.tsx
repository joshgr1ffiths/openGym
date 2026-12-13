'use client'
// On Today, in the on-phone build: steps and active energy from Apple Health, sent by the iPhone
// Shortcut to the mailbox (combined/inbox-client.js keeps them in localStorage as gf_health).
// The day on screen, its bar towards the step goal, and the week around it.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import Icon from './Icon'
import { IS_LOCAL } from '@/lib/client/local'
import { addDays } from '@/lib/client/format'

interface Health {
  steps?: Record<string, number>
  kcal?: Record<string, number>
  at?: number
  last?: { at?: number | string }
}

const GOAL_KEY = 'gf_steps_goal'
const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

function ago(at: number | undefined): string | null {
  if (!at) return null
  const min = Math.round((Date.now() - at) / 60000)
  if (min < 2) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

/** Monday of the week that holds iso (YYYY-MM-DD). */
function mondayOf(iso: string): string {
  const d = new Date(iso + 'T12:00:00')
  return addDays(iso, -((d.getDay() + 6) % 7))
}

export function StepsCard({ date }: { date: string }) {
  const [health, setHealth] = useState<Health | null>(null)
  const [goal, setGoal] = useState(10000)
  useEffect(() => {
    if (!IS_LOCAL) return
    const load = () => {
      setHealth(read<Health | null>('gf_health', null))
      setGoal(read<number>(GOAL_KEY, 10000))
    }
    load()
    // a pull from the mailbox brings new numbers while Today is open
    window.addEventListener('gf-inbox', load)
    window.addEventListener('focus', load)
    return () => {
      window.removeEventListener('gf-inbox', load)
      window.removeEventListener('focus', load)
    }
  }, [])
  if (!IS_LOCAL) return null

  const has = !!health && Object.keys(health.steps ?? {}).length > 0
  if (!has) {
    return (
      <Link href="/gym/#/settings/data" className="card lrow tap" style={{ display: 'flex' }}>
        <span className="lrow-i" style={{ background: 'var(--red, #ff3b30)', color: '#fff' }}><Icon name="heart" /></span>
        <span className="lrow-m">
          <span className="lrow-t">Steps from Apple Health</span>
          <span className="lrow-s">Set up the Shortcut once, and your steps and active calories show here.</span>
        </span>
        <span className="lrow-c"><Icon name="chevronRight" /></span>
      </Link>
    )
  }

  const steps = health!.steps?.[date]
  const kcal = health!.kcal?.[date]
  const pct = steps ? Math.min(100, (steps / goal) * 100) : 0
  const mon = mondayOf(date)
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mon, i)
    return { d, n: health!.steps?.[d] ?? 0 }
  })
  const top = Math.max(goal, ...week.map((w) => w.n))
  const counted = week.filter((w) => w.n > 0)
  const avg = counted.length ? Math.round(counted.reduce((a, w) => a + w.n, 0) / counted.length) : 0
  const lastAt = typeof health!.last?.at === 'string' ? Date.parse(health!.last.at) : (health!.last?.at ?? health!.at)
  const when = ago(lastAt)

  function changeGoal() {
    const v = window.prompt('Daily step goal', String(goal))
    const n = v ? Math.round(Number(v.replace(/[^0-9]/g, ''))) : NaN
    if (n >= 1000 && n <= 100000) {
      localStorage.setItem(GOAL_KEY, JSON.stringify(n))
      setGoal(n)
    }
  }

  return (
    <section className="card steps-card" aria-labelledby="steps-h">
      <h2 id="steps-h" className="!mb-1 flex items-center justify-between">
        <span className="h-ic"><Icon name="heart" />Steps</span>
        <span className="small muted">{when ? `Apple Health · ${when}` : 'Apple Health'}</span>
      </h2>
      <div className="steps-head">
        <b className="num">{steps != null ? steps.toLocaleString('en-GB') : '–'}</b>
        <button type="button" className="num small muted" onClick={changeGoal} aria-label="Change the daily step goal">of {goal.toLocaleString('en-GB')}</button>
      </div>
      <div className="sbar" role="progressbar" aria-valuenow={steps ?? 0} aria-valuemin={0} aria-valuemax={goal} aria-label="Steps towards your goal">
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="steps-row">
        <span><Icon name="flame" /> <b className="num">{kcal != null ? Math.round(kcal).toLocaleString('en-GB') : '–'}</b> active kcal</span>
        {avg > 0 && <span className="muted">Week avg <b className="num">{avg.toLocaleString('en-GB')}</b></span>}
      </div>
      <div className="steps-week" aria-hidden>
        {week.map((w) => (
          <span key={w.d} className={w.d === date ? 'on' : ''}>
            <i style={{ height: `${w.n ? Math.max(6, (w.n / top) * 100) : 0}%` }} className={w.n >= goal ? 'met' : ''} />
            <em>{'MTWTFSS'[(new Date(w.d + 'T12:00:00').getDay() + 6) % 7]}</em>
          </span>
        ))}
      </div>
    </section>
  )
}
