import type { Metadata } from 'next'
import Link from 'next/link'

import { Icon } from '../components/Icon'
import { redirect } from 'next/navigation'

import { searchCatalogue } from '@/lib/content/browse'
import { formatDate } from '@/lib/content/format'
import { looksLikeCitation, lookupCitation, searchPublished, SNIPPET_MARKS } from '@/lib/content/search'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ q?: string; type?: string }> }

/** A scope that is one kind of record opens that tab with the query; cases and "all" stay here. */
const SCOPE_PAGES: Record<string, string> = { courts: '/courts', judges: '/judges', playlists: '/playlists', topics: '/topics' }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams
  return { title: q ? `Search: ${q}` : 'Search' }
}

function Snippet({ text }: { text: string }) {
  const parts = text.split(new RegExp(`(${SNIPPET_MARKS.open}[^${SNIPPET_MARKS.close}]*${SNIPPET_MARKS.close})`))
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith(SNIPPET_MARKS.open) ? <mark key={i}>{p.slice(1, -1)}</mark> : <span key={i}>{p}</span>,
      )}
    </>
  )
}

const GROUP_ICONS = { Topics: 'topic', Playlists: 'playlist', Judges: 'judge', Courts: 'court' } as const

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams
  const q = (sp.q ?? '').trim()
  const type = sp.type ?? 'all'
  if (q && SCOPE_PAGES[type]) redirect(`${SCOPE_PAGES[type]}?q=${encodeURIComponent(q)}`)

  if (q && looksLikeCitation(q)) {
    const hit = await lookupCitation(q)
    if (hit) redirect(`/judgments/${hit.slug}`)
  }
  const [hits, catalogue] = await Promise.all([
    q ? searchPublished(q) : Promise.resolve([]),
    q && type !== 'cases' ? searchCatalogue(q) : Promise.resolve(null),
  ])
  const groups = catalogue
    ? ([
        ['Topics', catalogue.topics.map((t) => ({ href: `/topics/${t.slug}`, name: t.name, side: `${t.cases} ${t.cases === 1 ? 'case' : 'cases'}` }))],
        ['Playlists', catalogue.playlists.map((p) => ({ href: `/playlists/${p.slug}`, name: p.name, side: `${p.cases} ${p.cases === 1 ? 'case' : 'cases'}` }))],
        ['Judges', catalogue.judges.map((j) => ({ href: `/judges/${j.slug}`, name: j.name, side: `${j.cases} ${j.cases === 1 ? 'case' : 'cases'}` }))],
        ['Courts', catalogue.courts.map((c) => ({ href: `/courts/${c.slug}`, name: c.name, side: `${c.cases} ${c.cases === 1 ? 'case' : 'cases'}` }))],
      ] as const).filter(([, items]) => items.length > 0)
    : []

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Search</p>
        <h1>{q ? `Results for “${q}”` : 'Search the judgments'}</h1>
        <form className="search" role="search" action="/search">
          {type === 'cases' && <input type="hidden" name="type" value="cases" />}
          <label htmlFor="q" className="sr-only">
            Search judgments or look up a citation
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Case name, topic or (2017) 10 SCC 1" />
          <button className="btn btn-primary" type="submit">
            Search
          </button>
        </form>
        <p className="search-hint">Searches the full text of published cases. A citation goes straight to its case.</p>
      </header>

      {groups.length > 0 && (
        <section className="section wrap" aria-label="Courts, judges, topics and playlists">
          <div className="catalogue-groups">
            {groups.map(([label, items]) => (
              <div key={label}>
                <h2 className="sidehead sidehead-icon">
                  <Icon name={GROUP_ICONS[label]} size={18} />
                  {label}
                </h2>
                <ul className="name-list name-list-stack">
                  {items.map((it) => (
                    <li key={it.href}>
                      <Link href={it.href}>{it.name}</Link> <span className="tnum">{it.side}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section wrap" aria-live="polite">
        {q && hits.length === 0 && groups.length === 0 && (
          <div className="empty">
            <p>
              Nothing in the published cases matches &ldquo;{q}&rdquo;
              {looksLikeCitation(q) ? ', and no published case has that citation' : ''}.
            </p>
            <p>
              Try fewer words, a party name such as &ldquo;Maneka&rdquo;, or browse by{' '}
              <Link href="/topics">topic</Link> or <Link href="/judges">judge</Link>.
            </p>
          </div>
        )}
        {hits.length > 0 && (
          <>
            <div className="section-head">
              <h2>
                {hits.length} {hits.length === 1 ? 'case' : 'cases'} in the full text
              </h2>
            </div>
            <ol className="casebook">
              {hits.map((h) => (
                <li key={h.slug}>
                  <Link className="case-row" href={`/judgments/${h.slug}${h.anchor ? `#${h.anchor}` : ''}`}>
                    <span className="case-num" aria-hidden="true">
                      ¶
                    </span>
                    <span className="case-title">{h.title}</span>
                    <span className="case-side tnum">
                      {h.matches > 0 ? `${h.matches} ${h.matches === 1 ? 'paragraph' : 'paragraphs'}` : 'title'}
                    </span>
                    <span className="case-meta">
                      <span className="tnum">{formatDate(h.decisionDate)}</span>
                      {h.snippet ? (
                        <>
                          {' — '}
                          <Snippet text={h.snippet} />
                        </>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </>
  )
}
