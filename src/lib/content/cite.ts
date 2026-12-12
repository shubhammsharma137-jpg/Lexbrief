import type { Judgment } from '@/payload-types'

import { formatDate } from './format'

/**
 * One citation formatter for the cite panel, copy button and Ask answers
 * (eng review, Section 2 finding 2). SCC-style first; other styles are deferred (D11).
 */
export function citeText(j: Pick<Judgment, 'title' | 'citations' | 'decisionDate'>): string {
  const list = j.citations ?? []
  const preferred = ['SCC', 'SCR', 'AIR'].map((r) => list.find((c) => c.reporter === r)?.text).filter(Boolean) as string[]
  const neutral = list.find((c) => c.reporter === 'neutral')?.text
  const parts = [j.title.trim()]
  if (preferred[0]) parts.push(preferred[0])
  if (neutral) parts.push(neutral)
  if (!preferred[0] && !neutral) parts.push(`decided ${formatDate(j.decisionDate)}`)
  return parts.join(', ')
}

/** Pinpoint form: "…, (2017) 10 SCC 1, para 297" or "…, op. 2, para 14". */
export function citeWithPinpoint(j: Pick<Judgment, 'title' | 'citations' | 'decisionDate'>, label: string): string {
  return `${citeText(j)}, ${label}`
}
