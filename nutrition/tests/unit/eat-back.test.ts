import { beforeEach, describe, expect, it } from 'vitest'
import { activeKcal, eatBackKcal, readEatBack, withEatBack, writeEatBack } from '@/lib/client/eatBack'

// node has no localStorage: a small one in memory
const mem = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear() },
})

describe('exercise eat-back', () => {
  beforeEach(() => localStorage.clear())

  it('is off by default, at half', () => {
    expect(readEatBack()).toEqual({ on: false, pct: 50 })
    expect(eatBackKcal('2026-12-13', readEatBack(), 500)).toBe(0)
  })

  it('adds the chosen share of active energy, rounded to 5', () => {
    expect(eatBackKcal('2026-12-13', { on: true, pct: 50 }, 512)).toBe(255)
    expect(eatBackKcal('2026-12-13', { on: true, pct: 100 }, 512)).toBe(510)
    expect(eatBackKcal('2026-12-13', { on: true, pct: 50 }, null)).toBe(0)
  })

  it('reads the day from the Health mailbox', () => {
    localStorage.setItem('gf_health', JSON.stringify({ steps: {}, kcal: { '2026-12-13': 400 } }))
    writeEatBack({ on: true, pct: 75 })
    expect(activeKcal('2026-12-13')).toBe(400)
    expect(activeKcal('2026-12-12')).toBeNull()
    expect(eatBackKcal('2026-12-13')).toBe(300)
  })

  it('puts the extra on energy and carbs, leaving protein and fat', () => {
    expect(withEatBack({ energy: 2200, protein: 160, carbohydrate: 220, fat: 70 }, 300)).toEqual({ energy: 2500, protein: 160, carbohydrate: 295, fat: 70 })
    expect(withEatBack({ energy: 2200 }, 0)).toEqual({ energy: 2200 })
    expect(withEatBack(null, 300)).toBeNull()
  })

  it('ignores a broken setting', () => {
    localStorage.setItem('gf_eatback', '{"on":true,"pct":900}')
    expect(readEatBack()).toEqual({ on: true, pct: 50 })
    localStorage.setItem('gf_eatback', 'nonsense')
    expect(readEatBack().on).toBe(false)
  })
})
