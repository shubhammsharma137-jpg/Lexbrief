import Link from 'next/link'

import type { CaseCard } from '@/lib/content/browse'
import { benchSize, formatDate } from '@/lib/content/format'
import { BRIEF_STATUS_LABELS } from '@/lib/content/status'
import { Icon } from './Icon'

const LANG: Record<string, string> = { en: 'English', hi: 'Hindi', ta: 'Tamil' }

/** One published case in a browse list: casebook row, numbered as shown. */
export function CaseCardRow({ c, number }: { c: CaseCard; number: number }) {
  const audio = c.audio.length > 0 ? `Audio in ${c.audio.map((l) => LANG[l] ?? l).join(', ')}` : null
  return (
    <Link className="case-row" href={`/judgments/${c.slug}`}>
      <span className="case-num">{String(number).padStart(2, '0')}</span>
      <span className="case-title">{c.title}</span>
      <span className={c.status === 'verified' ? 'case-side case-side-verified' : 'case-side'}>
        {c.status === 'verified' && <Icon name="verified" size={14} />}
        {c.status ? BRIEF_STATUS_LABELS[c.status] : 'Text only'}
      </span>
      <span className="case-meta">
        <span className="tnum">{[c.citation, formatDate(c.decisionDate)].filter(Boolean).join(' · ')}</span>
        {c.bench.length > 0 && <> · {benchSize(c.bench.length)}</>}
        {c.topics.length > 0 && (
          <span className="case-topics"> · {c.topics.filter((t) => t.slug !== 'constitutional-law').slice(0, 2).map((t) => t.name).join(', ') || c.topics[0].name}</span>
        )}
        {audio && (
          <span className="case-audio">
            {' · '}
            <Icon name="audio" size={14} />
            {audio}
          </span>
        )}
      </span>
    </Link>
  )
}

export function CaseList({ cases, offset = 0 }: { cases: CaseCard[]; offset?: number }) {
  return (
    <ol className="casebook">
      {cases.map((c, i) => (
        <li key={c.slug}>
          <CaseCardRow c={c} number={offset + i + 1} />
        </li>
      ))}
    </ol>
  )
}
