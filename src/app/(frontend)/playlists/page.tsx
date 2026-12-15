import type { Metadata } from 'next'
import Link from 'next/link'

import { listPlaylists, listTopics } from '@/lib/content/browse'

export const metadata: Metadata = { title: 'Playlists' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ topic?: string; q?: string }> }

export default async function PlaylistsPage({ searchParams }: Props) {
  const sp = await searchParams
  const topic = sp.topic && /^[a-z0-9-]+$/.test(sp.topic) ? sp.topic : undefined
  const q = (sp.q ?? '').trim().slice(0, 80) || undefined
  const [playlists, topics] = await Promise.all([listPlaylists({ topic, q }), listTopics()])
  const withPlaylists = topics.filter((t) => t.playlists > 0)

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Playlists</p>
        <h1>Cases to study in order</h1>
        <p className="standfirst">
          Each playlist follows one line of cases, chosen and ordered by our legal reviewers, so you can listen through a doctrine as it developed.
        </p>
      </header>
      <section className="section wrap" aria-labelledby="playlists-count">
        {withPlaylists.length > 1 && (
          <ul className="chips chips-filter" aria-label="Playlists by topic">
            <li>
              <Link href="/playlists" aria-current={!topic ? 'true' : undefined}>
                All topics
              </Link>
            </li>
            {withPlaylists.map((t) => (
              <li key={t.slug}>
                <Link href={`/playlists?topic=${t.slug}`} aria-current={topic === t.slug ? 'true' : undefined}>
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="section-head">
          <h2 id="playlists-count">
            {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
            {q ? ` matching “${q}”` : ''}
          </h2>
        </div>
        {playlists.length === 0 ? (
          <p className="empty">No playlist matches yet. Browse <Link href="/topics">topics</Link> instead.</p>
        ) : (
          <ol className="casebook">
            {playlists.map((p, i) => (
              <li key={p.slug}>
                <Link className="case-row" href={`/playlists/${p.slug}`}>
                  <span className="case-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="case-title">{p.name}</span>
                  <span className="case-side tnum">
                    {p.cases} {p.cases === 1 ? 'case' : 'cases'}
                  </span>
                  <span className="case-meta">
                    <span className="tnum">{[p.topic?.name, p.from && p.to ? `${p.from}–${p.to}` : null].filter(Boolean).join(' · ')}</span>
                    {p.description ? <> — {p.description}</> : null}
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
