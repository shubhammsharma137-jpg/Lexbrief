import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { formatDate } from '@/lib/content/format'
import { looksLikeCitation, lookupCitation, searchPublished, SNIPPET_MARKS } from '@/lib/content/search'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ q?: string }> }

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

export default async function SearchPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? '').trim()

  if (q && looksLikeCitation(q)) {
    const hit = await lookupCitation(q)
    if (hit) redirect(`/judgments/${hit.slug}`)
  }
  const hits = q ? await searchPublished(q) : []

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Search</p>
        <h1>{q ? `Results for “${q}”` : 'Search the judgments'}</h1>
        <form className="search" role="search" action="/search">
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

      <section className="section wrap" aria-live="polite">
        {q && hits.length === 0 && (
          <div className="empty">
            <p>
              Nothing in the published cases matches &ldquo;{q}&rdquo;
              {looksLikeCitation(q) ? ', and no published case has that citation' : ''}.
            </p>
            <p>
              Try fewer words, a party name such as &ldquo;Maneka&rdquo;, or browse the{' '}
              <Link href="/tracks/constitutional-law">Constitutional Law track</Link>.
            </p>
          </div>
        )}
        {hits.length > 0 && (
          <>
            <div className="section-head">
              <h2>
                {hits.length} {hits.length === 1 ? 'case' : 'cases'}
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
