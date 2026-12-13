// Gym & Food: the two gyms, there from the first open (The Gym Group Orpington and London Charing
// Cross). Their pages list the cardio kit, a free-weights area, plate-loaded, pin and cable
// machines; the kit below is what a Gym Group floor has, and Settings → Equipment edits it.
// Added once, only while no gym exists, so a gym you deleted or renamed stays that way.
import { ACC_V, ACCESSORIES } from './equipment.js'

const KIT = [
  'body weight', 'dumbbell', 'cable', 'barbell', 'leverage machine', 'band', 'kettlebell', 'resistance band',
  'weighted', 'smith machine', 'stability ball', 'medicine ball', 'ez barbell', 'roller', 'sled machine',
  'weight plate', 'rope', 'assisted', 'olympic barbell', 'stationary bike', 'elliptical machine', 'wheel roller',
  ...ACCESSORIES,
]
const FLAG = 'gf_gyms_seeded'

export function seedGyms(store) {
  try { if (localStorage.getItem(FLAG)) return false } catch { return false }
  const S = store.getState().S
  const done = () => { try { localStorage.setItem(FLAG, '1') } catch { /* no storage */ } }
  if (Array.isArray(S?.equipProfiles) && S.equipProfiles.length) { done(); return false }
  store.getState().update(s => {
    s.equipProfiles = [
      { id: 'gg-orpington', name: 'Orpington', equipment: [...KIT], accV: ACC_V },
      { id: 'gg-charing-cross', name: 'Charing Cross', equipment: [...KIT], accV: ACC_V },
    ]
    if (!s.activeEquipId) s.activeEquipId = 'gg-orpington'
  })
  done()
  return true
}
