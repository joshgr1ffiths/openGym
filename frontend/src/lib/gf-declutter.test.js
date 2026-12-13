// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { declutter, QUIET_OFF } from './gf-declutter.js'

const fakeStore = S => {
  const st = { S }
  return { getState: () => ({ S: st.S, update: fn => { const next = structuredClone(st.S); fn(next); st.S = next } }), get S() { return st.S } }
}

describe('declutter (Gym & Food)', () => {
  beforeEach(() => localStorage.clear())

  it('switches the noisy modules and the seasonal themes off once', () => {
    const store = fakeStore({ modules: { body: true }, seasonal: { christmasColors: true } })
    expect(declutter(store)).toBe(true)
    const S = store.S
    for (const id of QUIET_OFF) expect(S.modules[id]).toBe(false)
    expect(S.modules.body).toBe(true)
    expect(S.seasonal.christmas).toBe('off')
    expect(S.streakRuleAsk).toBe(false)
    expect(JSON.parse(localStorage.getItem('gym_tour_v1')).offered).toBeTruthy()
  })

  it('never runs again, so a module switched back on stays on', () => {
    const store = fakeStore({ modules: {} })
    declutter(store)
    store.getState().update(s => { s.modules.coach = true })
    expect(declutter(store)).toBe(false)
    expect(store.S.modules.coach).toBe(true)
  })

  it('keeps a streak rule already chosen', () => {
    const store = fakeStore({ streakRule: { id: 'gentle' }, streakRuleAsk: true })
    declutter(store)
    expect(store.S.streakRuleAsk).toBe(true)
  })
})
