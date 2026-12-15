import type { Metadata } from 'next'
import Link from 'next/link'

import { listTopics } from '@/lib/content/browse'

export const metadata: Metadata = { title: 'Topics' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ q?: string }> }

export default async function TopicsPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? '').trim().toLowerCase().slice(0, 80)
  const topics = (await listTopics()).filter((t) => !q || t.name.toLowerCase().includes(q))

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Topics</p>
        <h1>Browse by area of law</h1>
        <p className="standfirst">Every published case is filed under the doctrines it decides. Open a topic for its cases and playlists.</p>
      </header>
      <section className="section wrap" aria-label="Topics">
        <div className="section-head">
          <h2>{q ? `Topics matching “${q}”` : 'All topics'}</h2>
          <span className="case-side tnum">{topics.length}</span>
        </div>
        {topics.length === 0 ? (
          <p className="empty">No topic matches &ldquo;{q}&rdquo;.</p>
        ) : (
          <ol className="casebook">
            {topics.map((t) => (
              <li key={t.slug}>
                <Link className="case-row case-row-plain" href={`/topics/${t.slug}`}>
                  <span className="case-title">{t.name}</span>
                  <span className="case-side tnum">
                    {t.cases} {t.cases === 1 ? 'case' : 'cases'}
                    {t.playlists > 0 ? ` · ${t.playlists} ${t.playlists === 1 ? 'playlist' : 'playlists'}` : ''}
                  </span>
                  {t.description && <span className="case-meta">{t.description}</span>}
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  )
}
