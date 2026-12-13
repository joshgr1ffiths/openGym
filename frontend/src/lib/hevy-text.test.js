import { describe, it, expect } from 'vitest'
import { parseHevyText, parseSet, hevyTextToCSV, estimateMinutes } from './hevy-text.js'
import { parseImportFile } from './import-apps.js'

const PASTE = `Legs and push
Wednesday, Dec 9, 2026 at 13:09

Leg Press (Machine)
Set 1: 75 kg x 10 [Warmup]
Set 2: 77.3 kg x 12

Shoulder Press (Machine Plates)
"Starting resistance is 6.8kg"
Set 1: 10 kg x 10 [Warmup]
Set 2: 30 kg x 5 [Failure]

Lat Pulldown (Cable)
Set 1: 25 kg x 10

@hevyapp
https://hevy.com/workout/AAAAAAAAAAA

Upper
Thursday, Dec 3, 2026 at 6:07 PM

Bicep Curl (Dumbbell)
Set 1: 6 kg x 10
Set 2: 8 kg x 8

Stair Machine (Floors)
Set 1: 34 floors - 10min 0s

@hevyapp
https://hevy.com/workout/BBBBBBBBBBB`

describe('Hevy shared text', () => {
  it('reads each workout, its exercises, notes and set types', () => {
    const ws = parseHevyText(PASTE)
    expect(ws.map(w => w.title)).toEqual(['Legs and push', 'Upper'])
    expect(ws[0].start.getHours()).toBe(13)
    expect(ws[1].start.getHours()).toBe(18)
    expect(ws[1].start.getDate()).toBe(3)
    expect(ws[0].exercises.map(e => e.name)).toEqual(['Leg Press (Machine)', 'Shoulder Press (Machine Plates)', 'Lat Pulldown (Cable)'])
    expect(ws[0].exercises[1].note).toBe('Starting resistance is 6.8kg')
    expect(ws[0].exercises[1].sets.map(s => s.type)).toEqual(['warmup', 'failure'])
    expect(ws[1].exercises[1].sets[0]).toMatchObject({ sec: 600, extra: '34 floors' })
  })
  it('reads the set shapes Hevy writes', () => {
    expect(parseSet('77.3 kg x 12')).toMatchObject({ kg: 77.3, reps: 12, type: 'normal' })
    expect(parseSet('100 lbs x 5')).toMatchObject({ kg: 45.36, reps: 5 })
    expect(parseSet('+10 kg x 8 [Drop]')).toMatchObject({ kg: 10, reps: 8, type: 'dropset' })
    expect(parseSet('12 reps')).toMatchObject({ reps: 12 })
    expect(parseSet('1.2 km - 5min 30s')).toMatchObject({ km: 1.2, sec: 330 })
    expect(parseSet('45s')).toMatchObject({ sec: 45 })
    expect(parseSet('80 kg x 5 @ 8 rpe')).toMatchObject({ kg: 80, reps: 5, rpe: 8 })
  })
  it('estimates a length', () => {
    expect(estimateMinutes(parseHevyText(PASTE)[1])).toBe(20)
  })
  it('goes through the Hevy CSV importer', () => {
    const parsed = parseImportFile(hevyTextToCSV(parseHevyText(PASTE)), {})
    expect(parsed.source).toBe('Hevy')
    expect(parsed.workouts).toHaveLength(2)
    const legs = parsed.workouts.find(w => w.d === '2026-12-09')
    expect(legs.entries).toHaveLength(3)
    expect(legs.end - legs.start).toBeGreaterThan(0)
    console.log('UNMATCHED', parsed.unmatchedNames)
  })
})
