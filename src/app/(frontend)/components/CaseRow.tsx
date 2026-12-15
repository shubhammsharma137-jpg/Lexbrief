import Link from 'next/link'

import type { TrackItem } from '@/lib/content'
import { formatDate, primaryCitation } from '@/lib/content/format'

/**
 * `number` is the row's place in the list as shown. Stored track positions can have
 * gaps while a case is still hidden, and readers should not see 01, 03, 04.
 */
export function CaseRow({ item, number, statusLabel }: { item: TrackItem; number: number; statusLabel: string | null }) {
  const j = item.judgment
  const citation = primaryCitation(j)
  return (
    <Link className="case-row" href={`/judgments/${j.slug}`}>
      <span className="case-num">{String(number).padStart(2, '0')}</span>
      <span className="case-title">{j.title}</span>
      <span className="case-side">{statusLabel ?? ''}</span>
      <span className="case-meta">
        <span className="tnum">{[citation, formatDate(j.decisionDate)].filter(Boolean).join(' · ')}</span>
        {item.note ? <> — {item.note}</> : null}
      </span>
    </Link>
  )
}
