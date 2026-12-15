import type { Metadata } from 'next'
import Link from 'next/link'

import { CourtDrawing } from '../components/CourtDrawing'

import { listCourts } from '@/lib/content/browse'

export const metadata: Metadata = { title: 'Courts' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ q?: string }> }

const yearSpan = (from: number | null, to: number | null) => (from && to ? (from === to ? String(from) : `${from}–${to}`) : '')

export default async function CourtsPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? '').trim().toLowerCase()
  const courts = (await listCourts()).filter((c) => !q || `${c.name} ${c.shortName}`.toLowerCase().includes(q))

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Courts</p>
        <h1>Courts in LexBrief</h1>
        <p className="standfirst">
          LexBrief starts with the Supreme Court of India. High Courts follow once their judgments can be checked the same way.
        </p>
      </header>
      <section className="section wrap" aria-label="Courts">
        <div className="section-head">
          <h2>{q ? `Courts matching “${q}”` : 'All courts'}</h2>
          <span className="case-side tnum">{courts.length}</span>
        </div>
        {courts.length === 0 ? (
          <p className="empty">No court matches &ldquo;{q}&rdquo;.</p>
        ) : (
          <ol className="casebook">
            {courts.map((c) => (
              <li key={c.slug}>
                <Link className="case-row case-row-court" href={`/courts/${c.slug}`}>
                  <CourtDrawing slug={c.slug} name={c.name} />
                  <span className="case-title">{c.name}</span>
                  <span className="case-side tnum">
                    {c.cases} {c.cases === 1 ? 'case' : 'cases'}
                  </span>
                  <span className="case-meta tnum">
                    {c.judges} {c.judges === 1 ? 'judge' : 'judges'} on its benches · decided {yearSpan(c.from, c.to)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  )
}
