'use client'
// Settings → Targets, on this phone: add back a share of the day's exercise (lib/client/eatBack.ts).
// Turning it on pauses the weekly check-in and switches training-day targets off, since both
// already account for exercise in their own way; turning it off unpauses the check-in it paused.
import { useEffect, useState } from 'react'
import Icon from './Icon'
import { useApp } from './AppProvider'
import { Switch, toast, errorText } from './ui'
import { api, invalidate } from '@/lib/client/api'
import type { User } from '@/lib/client/types'
import { EAT_BACK_STEPS, activeKcal, eatBackKcal, readEatBack, writeEatBack, type EatBack } from '@/lib/client/eatBack'
import { localISO } from '@/lib/client/format'

export function EatBackSection() {
  const { t, user, setUser } = useApp()
  const [c, setC] = useState<EatBack>({ on: false, pct: 50 })
  const [busy, setBusy] = useState(false)
  useEffect(() => setC(readEatBack()), [])
  const today = localISO()
  const active = activeKcal(today)

  async function patchSettings(settings: Record<string, unknown>) {
    const res = await api<{ user: User }>('/api/v1/me', { method: 'PATCH', body: { settings } })
    setUser(res.user)
  }

  async function toggle(on: boolean) {
    setBusy(true)
    try {
      const next: EatBack = { ...c, on }
      if (on) {
        const settings: Record<string, unknown> = {}
        if (!user.settings.checkIn?.paused) {
          settings.checkIn = { ...user.settings.checkIn, paused: true }
          next.pausedCheckIn = true
        }
        if (user.settings.dayTargets?.enabled) settings.dayTargets = { ...user.settings.dayTargets, enabled: false }
        if (Object.keys(settings).length) await patchSettings(settings)
      } else {
        if (c.pausedCheckIn && user.settings.checkIn?.paused) await patchSettings({ checkIn: { ...user.settings.checkIn, paused: false } })
        delete next.pausedCheckIn
      }
      writeEatBack(next)
      setC(next)
      invalidate('/api/v1/checkin', '/api/v1/me/targets', '/api/v1/analytics/')
    } catch (e) {
      toast(errorText(e, t), true)
    } finally {
      setBusy(false)
    }
  }
  function setPct(pct: number) {
    const next = { ...c, pct }
    writeEatBack(next)
    setC(next)
  }

  const add = eatBackKcal(today, c, active)
  return (
    <section className="sect">
      <span className="sect-t">Exercise</span>
      <div className="sect-b">
        <div className="lrow">
          <span className="lrow-i" style={{ '--tint': 'var(--red)' } as React.CSSProperties}><Icon name="flame" /></span>
          <span className="lrow-m">
            <span className="lrow-t">Eat back exercise calories</span>
            <span className="lrow-s">Each day&apos;s target goes up by part of your active calories from Apple Health.</span>
          </span>
          <Switch checked={c.on} onChange={(v) => void toggle(v)} label="Eat back exercise calories" disabled={busy} />
        </div>
        {c.on && (
          <div className="lrow !flex-wrap gap-y-2">
            <span className="lrow-m"><span className="lrow-t">How much to add back</span></span>
            <div className="chips w-full" role="radiogroup" aria-label="How much to add back">
              {EAT_BACK_STEPS.map((p) => (
                <button key={p} role="radio" aria-checked={c.pct === p} className={'chip' + (c.pct === p ? ' on' : '')} onClick={() => setPct(p)}>{p}%</button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="sect-f">
        {c.on
          ? `${active != null ? `Today: ${Math.round(active)} active kcal, so ${add} kcal added. ` : 'No active calories from Apple Health today yet. '}Watches tend to overcount, so half is a safe start. The weekly check-in is paused while this is on, and training-day targets are off.`
          : 'Off: your target stays the same every day, and the weekly check-in adjusts it from your weight trend.'}
      </div>
    </section>
  )
}
