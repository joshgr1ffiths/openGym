// Gym & Food: a quieter app, once. The phone-only build has no server, no watch app and no
// community, and the owner asked for no Christmas extras, so on the first open of this version:
//   - the modules that cannot work here or only add noise are switched off (Settings → Modules
//     switches any of them back on, and this never runs again to undo that)
//   - the seasonal themes are off, Christmas included
//   - the "How much app do you want?" card, the tour offer and the streak question are answered
// Run once per phone (flag gf_declutter_v1).
import { readTour, markOffered } from './tour.js'

const FLAG = 'gf_declutter_v1'
export const QUIET_OFF = ['seasonal', 'coach', 'community', 'integrations', 'watch', 'checkin', 'videos']

export function declutter(store) {
  try { if (localStorage.getItem(FLAG)) return false } catch { return false }
  store.getState().update(s => {
    s.modules = { ...(s.modules && typeof s.modules === 'object' ? s.modules : {}) }
    for (const id of QUIET_OFF) s.modules[id] = false
    s.seasonal = { ...(s.seasonal || {}), christmas: 'off', halloween: 'off' }
    if (!s.streakRule) s.streakRuleAsk = false
  })
  if (!readTour().offered) markOffered()
  try { localStorage.setItem(FLAG, '1') } catch { /* no storage */ }
  return true
}
