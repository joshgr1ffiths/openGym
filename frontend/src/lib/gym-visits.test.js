import { describe, it, expect } from 'vitest'
import { visitsOf, usualGymFor, visitsPerWeek, visitsInMonth, prevMonth } from './gym-visits.js'

const O = { id: 'o', name: 'Orpington' }, C = { id: 'c', name: 'Charing Cross' }
const w = (d, g) => ({ id: d + (g?.id || ''), d, ...(g ? { gym: { id: g.id, name: g.name } } : {}) })
const S = workouts => ({ equipProfiles: [O, C], workouts })

describe('gym visits', () => {
  it('counts two workouts on one day at one gym as one visit', () => {
    expect(visitsOf(S([w('2026-12-01', O), w('2026-12-01', O), w('2026-12-01', C)]))).toHaveLength(2)
  })
  it('suggests the usual gym for the weekday', () => {
    // Mondays at Charing Cross, Saturdays at Orpington
    const s = S([w('2026-11-23', C), w('2026-11-30', C), w('2026-11-28', O), w('2026-12-05', O), w('2026-12-07', O)])
    expect(usualGymFor(s, '2026-12-14')).toBe('c') // a Monday: 2 at C, 1 at O
    expect(usualGymFor(s, '2026-12-12')).toBe('o') // a Saturday
    expect(usualGymFor(S([w('2026-12-01', C)]), '2026-12-12')).toBe('c') // no Saturday yet: the latest
    expect(usualGymFor({ workouts: [w('2026-12-01', C)] }, '2026-12-12')).toBe(null) // no gyms
  })
  it('counts visits per week, this week last', () => {
    const s = S([w('2026-12-07', O), w('2026-12-09', C), w('2026-12-13', null), w('2026-12-01', O)])
    const weeks = visitsPerWeek(s, '2026-12-13', 2)
    expect(weeks.map(x => x.start)).toEqual(['2026-11-30', '2026-12-07'])
    expect(weeks[1]).toEqual({ start: '2026-12-07', total: 3, by: { o: 1, c: 1 } })
    expect(weeks[0].total).toBe(1)
  })
  it('counts each gym in a month, zero included', () => {
    const s = S([w('2026-12-01', O), w('2026-12-03', O), w('2026-11-30', C)])
    expect(visitsInMonth(s, '2026-12')).toEqual([{ id: 'o', name: 'Orpington', n: 2 }, { id: 'c', name: 'Charing Cross', n: 0 }])
    expect(prevMonth('2026-01')).toBe('2025-12')
  })
})
