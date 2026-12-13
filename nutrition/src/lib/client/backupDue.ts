// Gym & Food (combined build): when each half was last backed up, so Today can remind once a week.
// Both halves live only on this phone, so a backup file is the only other copy.
const KEY = { food: 'gf_backup_food', gym: 'gf_backup_gym' } as const
const WEEK = 7 * 24 * 3600 * 1000

export type BackupKind = keyof typeof KEY

function read(k: BackupKind): number {
  try { return Number(localStorage.getItem(KEY[k])) || 0 } catch { return 0 }
}

export function markBackedUp(k: BackupKind, now = Date.now()) {
  try { localStorage.setItem(KEY[k], String(now)) } catch { /* storage full or blocked */ }
}

/** The halves whose last backup is over a week old (or never made). */
export function backupsDue(now = Date.now()): BackupKind[] {
  let hasGym = false
  try { hasGym = !!localStorage.getItem('gym_state_v1') } catch { /* no storage */ }
  const kinds: BackupKind[] = hasGym ? ['food', 'gym'] : ['food']
  return kinds.filter((k) => now - read(k) > WEEK)
}

/** The gym app's own backup format (its Settings → Export): the saved state as JSON. */
export function saveGymBackup(): boolean {
  let json: string | null = null
  try { json = localStorage.getItem('gym_state_v1') } catch { /* no storage */ }
  if (!json) return false
  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'opengym-backup-' + new Date().toISOString().slice(0, 10) + '.json'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  markBackedUp('gym')
  return true
}
