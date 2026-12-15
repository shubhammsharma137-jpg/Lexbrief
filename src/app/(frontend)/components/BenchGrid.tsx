import Link from 'next/link'

import type { Portrait } from '@/lib/content/browse'
import { JudgeAvatar } from './JudgeAvatar'

type Member = { slug: string; name: string; portrait: Portrait | null; note: string }

/** Judges in equal cells: tile, name, one line of detail. Two across on a phone, four on a desktop. */
export function BenchGrid({ judges }: { judges: Member[] }) {
  return (
    <ul className="bench-grid">
      {judges.map((j) => (
        <li key={j.slug}>
          <Link href={`/judges/${j.slug}`}>
            <JudgeAvatar name={j.name} portrait={j.portrait} size={64} />
            <span className="bench-grid-name">{j.name}</span>
            <span className="bench-grid-note tnum">{j.note}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
