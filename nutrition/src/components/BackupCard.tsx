'use client'
// On Today, in the on-phone build: one card when a backup is over a week old. Tapping it opens
// Settings → Data, where the food and gym backups are saved.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import Icon from './Icon'
import { IS_LOCAL } from '@/lib/client/local'
import { backupsDue } from '@/lib/client/backupDue'

export function BackupCard() {
  const [due, setDue] = useState<string[]>([])
  useEffect(() => {
    if (IS_LOCAL) setDue(backupsDue())
  }, [])
  if (!due.length) return null
  const what = due.length === 2 ? 'food and gym data' : due[0] === 'gym' ? 'gym data' : 'food diary'
  return (
    <Link href="/settings/data" className="card lrow tap" style={{ display: 'flex' }}>
      <span className="lrow-i"><Icon name="download" /></span>
      <span className="lrow-m">
        <span className="lrow-t">Time for a backup</span>
        <span className="lrow-s">Your {what} is only on this phone. Save a copy somewhere safe.</span>
      </span>
      <span className="lrow-c"><Icon name="chevronRight" /></span>
    </Link>
  )
}
