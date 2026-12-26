import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getReader } from '@/lib/auth/session'
import { getPublishedJudgment } from '@/lib/content'
import { getConsent } from '@/lib/events'
import { LANGUAGE_NAMES } from '@/lib/ai/config'
import { isSaved, listNotes } from '@/lib/library'
import { citeText } from '@/lib/content/cite'
import { benchSize, formatDate, primaryCitation } from '@/lib/content/format'
import { pdfLink } from '@/lib/content/paragraphs'
import type { Judge } from '@/payload-types'
import { AudioBrief } from './AudioBrief'
import { BriefView } from './BriefView'
import { CiteBlock } from './CiteBlock'
import { ReaderTabs } from './ReaderTabs'
import { CaseTracker } from './CaseTracker'
import { LibraryBlock } from './LibraryBlock'
import { JudgmentOutline } from './JudgmentOutline'
import { ParagraphSheet, PdfIcon } from './ParagraphSheet'
import { ReportError } from './ReportError'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const bundle = await getPublishedJudgment(slug)
  if (!bundle) return { title: 'Judgment not found' }
  const j = bundle.judgment
  const citation = primaryCitation(j)
  const description = bundle.brief?.summary?.slice(0, 300) || `${j.title}${citation ? `, ${citation}` : ''}: Supreme Court of India judgment with brief and paragraph links.`
  const title = citation ? `${j.title}, ${citation}` : j.title
  return {
    title,
    description,
    alternates: { canonical: `/judgments/${slug}` },
    openGraph: { type: 'article', title, description, url: `/judgments/${slug}`, publishedTime: j.decisionDate ?? undefined },
  }
}

const judgeName = (j: number | Judge) => (typeof j === 'object' ? j : null)

/** Reporter order: CJI first, then as listed; "J.S. Khehar, CJI, J. Chelameswar, … JJ." */
function beforeLine(bench: (number | Judge)[], presiding: number | Judge | null | undefined): string {
  const judges = bench.map(judgeName).filter(Boolean) as Judge[]
  if (judges.length === 0) return ''
  const cjiId = typeof presiding === 'object' && presiding ? presiding.id : presiding
  const cji = judges.find((j) => j.id === cjiId)
  const rest = judges.filter((j) => j !== cji)
  const names = [...(cji ? [`${cji.name}, CJI`] : []), ...rest.map((j) => j.name)]
  if (rest.length === 0) return names.join(', ')
  return `${names.join(', ')}, ${rest.length > 1 ? 'JJ.' : 'J.'}`
}

export default async function JudgmentPage({ params }: Props) {
  const { slug } = await params
  const [bundle, reader] = await Promise.all([getPublishedJudgment(slug), getReader()])
  if (!bundle) notFound()

  const { judgment: j, opinions, outline, keyParagraphs: keyParas, brief, audio } = bundle
  const citation = primaryCitation(j)
  const court = typeof j.court === 'object' ? j.court.name : 'Supreme Court of India'
  const bench = (j.bench ?? []) as (number | Judge)[]
  const opinionCount = opinions.length
  const pdf = pdfLink(j.sourceUrl)

  const verified = brief?.status === 'verified'
  const tracking = reader ? Boolean((await getConsent(reader.id))?.usageEvents) : false

  // Structured data for search engines: the brief as an article about this judgment, based on the court's PDF.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: citation ? `${j.title}, ${citation}` : j.title,
    description: brief?.summary ?? undefined,
    inLanguage: 'en-IN',
    isAccessibleForFree: true,
    about: { '@type': 'Thing', name: j.title, description: `Judgment of the ${court}, ${formatDate(j.decisionDate)}` },
    isBasedOn: j.sourceUrl ?? undefined,
    citation: citation ?? undefined,
    publisher: { '@type': 'Organization', name: 'LexBrief' },
    mainEntityOfPage: `/judgments/${j.slug}`,
  }

  return (
    <article className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      {tracking && <CaseTracker judgmentId={j.id} />}
      <ParagraphSheet slug={j.slug} opinionCount={opinionCount} />
      <p className="runhead">
        <strong className="tnum">{citation ?? formatDate(j.decisionDate)}</strong>
        <span>{court}</span>
      </p>

      <header className="case-head">
        <h1>{j.title}</h1>
        {bench.length > 0 && (
          <p className="before">
            <b>BEFORE:</b> {beforeLine(bench, j.presiding)}
            <br />
            <span className="tnum">
              {benchSize(bench.length)} · decided {formatDate(j.decisionDate)}
            </span>
          </p>
        )}
        {pdf && (
          <p className="case-pdf">
            <a className="btn btn-secondary" href={pdf} target="_blank" rel="noopener noreferrer">
              <PdfIcon />
              Full judgment (PDF)
              <span className="sr-only"> opens in a new tab</span>
            </a>
          </p>
        )}
        {brief &&
          (verified ? (
            <p className="stamp">
              Verified by a legal reviewer
              {brief.verifiedAt ? <span className="tnum"> · {formatDate(brief.verifiedAt)}</span> : null}
            </p>
          ) : (
            <p className="stamp stamp-draft">AI draft · not yet reviewed</p>
          ))}
      </header>

      <div className="reader-grid">
        <div>
          <AudioBrief
            tracks={audio.map((a) => ({
              language: a.language,
              label: LANGUAGE_NAMES[a.language],
              url: a.url,
              duration: a.durationSeconds,
              sentences: (a.sentences as { text: string; start: number; end: number }[] | null) ?? [],
            }))}
          />

          <ReaderTabs
            tabs={[
              {
                id: 'brief',
                label: 'Brief',
                content: brief ? (
                  <BriefView brief={brief} keyParas={keyParas} opinionCount={opinionCount} />
                ) : (
                  <p className="empty">The brief for this case is still being written.</p>
                ),
              },
              {
                id: 'judgment',
                label: 'Judgment',
                content: (
                  <JudgmentOutline
                    pdf={pdf}
                    opinions={opinions.map((o) => {
                      const row = outline.find((r) => r.index === o.index)
                      return { index: o.index, label: o.label, paragraphs: row?.paragraphs ?? 0, firstPage: row?.firstPage ?? null }
                    })}
                  />
                ),
              },
              {
                id: 'cited',
                label: 'Cited',
                content: <CitedView judgment={j} />,
              },
              {
                id: 'ask',
                label: 'Ask',
                content: (
                  <div className="panel">
                    <h2 className="sidehead">Ask this case</h2>
                    <p>
                      Ask a question about this judgment and get an answer that cites its paragraphs. Answers
                      that cannot be tied to a paragraph are left out.
                    </p>
                    <p className="hint">Coming in the next release.</p>
                  </div>
                ),
              },
            ]}
          />
          <p className="legal-note">
            A research aid, not legal advice. Paragraph numbers follow the court&rsquo;s numbering in each
            opinion. Text: Supreme Court of India, via the AWS Open Data mirror (CC BY 4.0).
          </p>
        </div>

        <aside className="reader-aside" aria-label="Case details and actions">
          <div className="aside-block">
            <h2>Case details</h2>
            <dl className="facts-list">
              <dt>Decided</dt>
              <dd className="tnum">{formatDate(j.decisionDate)}</dd>
              {j.caseNumber && (
                <>
                  <dt>Case</dt>
                  <dd>{j.caseNumber}</dd>
                </>
              )}
              {(j.citations ?? []).map((c) => (
                <span key={c.id ?? c.text} style={{ display: 'contents' }}>
                  <dt>{c.reporter === 'neutral' ? 'Neutral' : c.reporter}</dt>
                  <dd className="tnum">{c.text}</dd>
                </span>
              ))}
              {bench.length > 0 && (
                <>
                  <dt>Bench</dt>
                  <dd>{benchSize(bench.length)}</dd>
                </>
              )}
            </dl>
          </div>
          <div className="aside-block" id="library">
            <h2>Your library</h2>
            <LibraryBlock
              judgmentId={j.id}
              slug={j.slug}
              signedIn={Boolean(reader)}
              saved={reader ? await isSaved(reader.id, j.id) : false}
              notes={reader ? (await listNotes(reader.id, j.id)).map(({ id, anchor, body }) => ({ id, anchor, body })) : []}
            />
          </div>
          <div className="aside-block" id="cite">
            <h2>Cite</h2>
            <CiteBlock text={citeText(j)} />
          </div>
          <div className="aside-block" id="report">
            <h2>Report an error</h2>
            <ReportError judgmentId={j.id} />
          </div>
        </aside>
      </div>

      <nav className="bottom-bar" aria-label="Case actions">
        <a href="#brief-top">Brief</a>
        <a href="#library">Save</a>
        <a href="#cite">Cite</a>
        <a href="#report">Report</a>
        <Link href="/">Home</Link>
      </nav>
    </article>
  )
}

function CitedView({ judgment }: { judgment: Awaited<ReturnType<typeof getPublishedJudgment>> extends infer B ? (B extends { judgment: infer J } ? J : never) : never }) {
  const cited = (judgment.citedCases ?? []).filter((c) => typeof c === 'object')
  const statutes = (judgment.statutes ?? []).filter((s) => typeof s === 'object')
  return (
    <div>
      <section className="brief-section">
        <h2 className="sidehead">Cases cited that are in LexBrief</h2>
        {cited.length === 0 ? (
          <p className="empty">None of the cases this judgment cites are in LexBrief yet.</p>
        ) : (
          <ul>
            {cited.map((c) =>
              typeof c === 'object' ? (
                <li key={c.id}>
                  <Link href={`/judgments/${c.slug}`}>{c.title}</Link>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </section>
      <section className="brief-section">
        <h2 className="sidehead">Statutes</h2>
        {statutes.length === 0 ? (
          <p className="empty">No statutes linked yet.</p>
        ) : (
          <ul>
            {statutes.map((s) => (typeof s === 'object' ? <li key={s.id}>{s.title}</li> : null))}
          </ul>
        )}
      </section>
    </div>
  )
}
