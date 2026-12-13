'use client'
// Today: the calories added back for the day's exercise (lib/client/eatBack.ts), as a number the
// targets use and a chip in the header row that says so.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import Icon from './Icon'
import { IS_LOCAL } from '@/lib/client/local'
import { eatBackKcal } from '@/lib/client/eatBack'

/** The kcal added to that day's target; follows new Health uploads and the setting. */
export function useEatBack(date: string): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!IS_LOCAL) return
    const load = () => setN(eatBackKcal(date))
    load()
    window.addEventListener('gf-inbox', load)
    window.addEventListener('gf-eatback', load)
    window.addEventListener('focus', load)
    return () => {
      window.removeEventListener('gf-inbox', load)
      window.removeEventListener('gf-eatback', load)
      window.removeEventListener('focus', load)
    }
  }, [date])
  return n
}

export function EatBackChip({ kcal }: { kcal: number }) {
  if (!kcal) return null
  return (
    <Link href="/settings/targets" className="train-chip done">
      <Icon name="flame" /> +{kcal.toLocaleString('en-GB')} kcal from exercise
    </Link>
  )
}
