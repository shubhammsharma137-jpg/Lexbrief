import type { Judgment } from '@/payload-types'

const REPORTER_ORDER = ['SCC', 'neutral', 'AIR', 'SCR', 'other'] as const

/** The citation shown first: SCC, then neutral, AIR, SCR. */
export function primaryCitation(j: Pick<Judgment, 'citations'>): string | null {
  const list = j.citations ?? []
  for (const r of REPORTER_ORDER) {
    const hit = list.find((c) => c.reporter === r)
    if (hit) return hit.text
  }
  return null
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "24 August 2017", in UTC so a date never shifts by timezone. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** "3:05" */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "Nine-judge bench" */
export function benchSize(n: number): string {
  const words = ['', 'Single-judge', 'Two-judge', 'Three-judge', 'Four-judge', 'Five-judge', 'Six-judge', 'Seven-judge', 'Eight-judge', 'Nine-judge', 'Ten-judge', 'Eleven-judge', 'Twelve-judge', 'Thirteen-judge']
  return `${words[n] ?? `${n}-judge`} bench`
}
