// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest'
import { seedGyms } from './gf-gyms.js'

const fakeStore = S => {
  const st = { S }
  return { getState: () => ({ S: st.S, update: fn => { const c = structuredClone(st.S); fn(c); st.S = c } }), st }
}

describe('seedGyms', () => {
  beforeEach(() => localStorage.clear())
  it('adds Orpington and Charing Cross once, Orpington active', () => {
    const s = fakeStore({})
    expect(seedGyms(s)).toBe(true)
    expect(s.st.S.equipProfiles.map(p => p.name)).toEqual(['Orpington', 'Charing Cross'])
    expect(s.st.S.activeEquipId).toBe('gg-orpington')
    s.st.S.equipProfiles = []
    expect(seedGyms(s)).toBe(false) // deleted later: not added back
  })
  it('leaves gyms you made alone', () => {
    const s = fakeStore({ equipProfiles: [{ id: 'x', name: 'Home' }] })
    expect(seedGyms(s)).toBe(false)
    expect(s.st.S.equipProfiles).toHaveLength(1)
  })
})
