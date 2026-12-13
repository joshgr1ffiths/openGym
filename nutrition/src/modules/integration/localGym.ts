// The combined app (combined/README.md in the openGym fork): openGym runs next door at /gym/ on
// the same site, with its data in this browser's localStorage (gym_state_v1). The worker that is
// this app's server cannot read localStorage, so the page hands the state over
// (local/client.ts, message 'gym-state') and the openGym link reads it from here instead of
// asking a server (integration/opengym.ts, LOCAL_BASE).
//
// Elsewhere (a server, the Android app on its own) nothing ever arrives and this stays null.

let raw: string | null = null
let parsed: unknown = null

export function setLocalGymState(next: string | null) {
  if (next === raw) return
  raw = next
  try {
    parsed = next ? JSON.parse(next) : null
  } catch {
    parsed = null
  }
}

/** openGym's state as its own page keeps it, or null when there is no openGym next door. */
export function localGymState(): unknown {
  return parsed
}
