// @vitest-environment happy-dom
import { describe, it, expect, beforeAll } from 'vitest'
import { applyUpload, sportOfType } from './health-inbox.js'
import '../../../combined/inbox-client.js'

let lib
beforeAll(() => { lib = globalThis.gfInboxLib })

const TEXT = `steps|2026-12-13|8,532
kcal|13 Dec 2026|512.4 kcal
workout|2026-12-12T07:00:00|2026-12-12T07:42:00|Running|Zepp Life|7.1
workout|2026-12-12T07:02:00|2026-12-12T07:41:00|Running|Strava|7.0
workout|12 Dec 2026 at 18:00|12 Dec 2026 at 18:50|Traditional Strength Training|Zepp Life|
workout|2026-12-11T12:00:00|2026-12-11T12:30:00|Outdoor Walk|Zepp Life|2
workout|2026-12-10T19:00:00|2026-12-10T20:00:00|Soccer|Zepp Life|
weight|13 Dec 2026 at 07:30|82.4 kg
nonsense line`

describe('Health lines from the Shortcut', () => {
  it('reads steps, energy, workouts and weigh-ins', () => {
    const p = lib.parseHealthLines(TEXT)
    expect(p.steps).toEqual([{ d: '2026-12-13', n: 8532, v: 8532, src: '' }])
    expect(p.kcal.map(x => [x.d, x.n, x.src])).toEqual([['2026-12-13', 512, '']])
    expect(p.workouts).toHaveLength(5)
    expect(p.workouts[2].end - p.workouts[2].start).toBe(50 * 60e3)
    expect(p.weights[0]).toMatchObject({ d: '2026-12-13', w: 82.4 })
  })
  it('reads the date shapes Shortcuts writes', () => {
    expect(lib.when('Dec 13, 2026 at 7:30 PM').getHours()).toBe(19)
    expect(lib.when('Sunday, 13 December 2026').getDate()).toBe(13)
    expect(lib.num('1,234.5')).toBe(1234.5)
    expect(lib.num('82,4')).toBe(82.4)
  })
  it('keeps the newest upload of a day', () => {
    const stores = { health: { steps: {}, kcal: {} }, gym: [], advice: [] }
    lib.take({ id: '1', kind: 'health', body: 'steps|2026-12-13|4000' }, stores)
    lib.take({ id: '2', kind: 'health', body: 'steps|2026-12-13|8000' }, stores)
    expect(stores.health.steps['2026-12-13']).toBe(8000)
    expect(stores.gym).toHaveLength(0)
  })
  it('maps workout names to sports', () => {
    expect(sportOfType('Running')).toBe('run')
    expect(sportOfType('Outdoor Cycling')).toBe('ride')
    expect(sportOfType('Outdoor Walk')).toBe('walk')
    expect(sportOfType('Traditional Strength Training')).toBe('strength')
    expect(sportOfType('Stair Climbing')).toBe('gym')
    expect(sportOfType('Soccer')).toBe('football')
  })
  it('takes workouts in once: Zepp and Strava as one run, no walk, no gym session, not over a logged workout', () => {
    const p = lib.parseHealthLines(TEXT)
    const gymStart = new Date('2026-12-10T19:10:00').getTime()
    const S = { workouts: [{ id: 'g', d: '2026-12-10', start: gymStart, end: gymStart + 3600e3 }], bodyweight: [] }
    const r = applyUpload(S, { workouts: p.workouts, weights: p.weights }, new Date('2026-12-13T12:00:00').getTime())
    expect(r).toEqual({ activities: 1, weights: 1 })
    expect(Object.values(S.activities).map(a => a.sport)).toEqual(['run'])
    // the same upload again adds nothing
    expect(applyUpload(S, { workouts: p.workouts, weights: p.weights }, new Date('2026-12-13T12:00:00').getTime()).activities).toBe(0)
    expect(S.bodyweight[0].ins).toHaveLength(1)
  })

  it('reads a UK iPhone\'s dates, day first', () => {
    const p = lib.parseHealthLines('Steps |06/12/2026, 12:00|38257\nkcal | 13 Dec 2026 at 22:04| 733.8\n0')
    expect(p.steps.map(x => [x.d, x.n])).toEqual([['2026-12-06', 38257]])
    expect(p.kcal.map(x => [x.d, x.n])).toEqual([['2026-12-13', 734]])
  })

  it('keeps the highest source of a day instead of adding them up', () => {
    const stores = { health: { steps: { '2026-12-14': 10631 }, kcal: {} }, gym: [], advice: [] }
    lib.take({ id: 'a', kind: 'health', at: 1, body: 'steps|14/12/2026|5600|iPhone\nsteps|14/12/2026|5031|Zepp\nkcal|14/12/2026|400|iPhone\nkcal|14/12/2026|520|Zepp' }, stores)
    expect(stores.health.steps['2026-12-14']).toBe(5600)
    expect(stores.health.kcal['2026-12-14']).toBe(520)
  })

  it('adds up raw samples per source, then keeps the highest source', () => {
    const stores = { health: { steps: {}, kcal: {} }, gym: [], advice: [] }
    const body = [
      'Steps|14/12/2026, 08:10|1200|Josh’s iPhone', 'Steps|14/12/2026, 12:40|2400|Josh’s iPhone', 'Steps|14/12/2026, 18:05|2000|Josh’s iPhone',
      'Steps|14/12/2026, 08:11|1150|Zepp', 'Steps|14/12/2026, 12:41|2380|Zepp',
      'Steps|13/12/2026, 10:00|900|Josh’s iPhone',
      'kcal|14/12/2026, 08:10|0.6|Zepp', 'kcal|14/12/2026, 08:11|0.6|Zepp', 'kcal|14/12/2026, 08:12|0.6|Zepp',
    ].join('\n')
    lib.take({ id: 'b', kind: 'health', at: 1, body }, stores)
    expect(stores.health.steps).toEqual({ '2026-12-14': 5600, '2026-12-13': 900 })
    expect(stores.health.kcal['2026-12-14']).toBe(2)
  })
})
