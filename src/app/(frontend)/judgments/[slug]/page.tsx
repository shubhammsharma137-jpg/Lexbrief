import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getReader } from '@/lib/auth/session'
import { getPublishedJudgment } from '@/lib/content'
import { getConsent } from '@/lib/events'
import { isSaved, listNotes } from '@/lib/library'
import { citeText } from '@/lib/content/cite'
import { benchSize, formatDate, primaryCitation } from '@/lib/content/format'
import { paragraphLabel } from '@/lib/content/paragraphs'
import type { Judge, Paragraph } from '@/payload-types'
import { AudioBrief } from './AudioBrief'
import { BriefView } from './BriefView'
import { CiteBlock } from './CiteBlock'
import { ReaderTabs } from './ReaderTabs'
import { CaseTracker } from './CaseTracker'
import { LibraryBlock } from './LibraryBlock'
import { ReportError } from './ReportError'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const bundle = await getPublishedJudgment(slug)
  if (!bundle) return { title: 'Judgment not found' }
  return { title: bundle.judgment.title, description: bundle.brief?.summary ?? undefined }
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

  const { judgment: j, opinions, paragraphs, brief, audio } = bundle
  const citation = primaryCitation(j)
  const court = typeof j.court === 'object' ? j.court.name : 'Supreme Court of India'
  const bench = (j.bench ?? []) as (number | Judge)[]
  const opinionCount = opinions.length
  const keyParas = paragraphs.filter((p) => p.isKey)
  const byOpinion = new Map<number, Paragraph[]>()
  for (const p of paragraphs) byOpinion.set(p.opinionIndex, [...(byOpinion.get(p.opinionIndex) ?? []), p])

  const verified = brief?.status === 'verified'
  const tracking = reader ? Boolean((await getConsent(reader.id))?.usageEvents) : false

  return (
    <article className="wrap">
      {tracking && <CaseTracker judgmentId={j.id} />}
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
          <AudioBrief audio={audio ? { url: audio.url, duration: audio.durationSeconds, sentences: (audio.sentences as { text: string; start: number; end: number }[] | null) ?? [] } : null} />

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
                  <div>
                    {opinions.map((o) => (
                      <section key={o.id} aria-labelledby={`op-${o.index}`}>
                        <h2 className="opinion-head" id={`op-${o.index}`}>
                          {opinionCount > 1 ? `${o.index}. ` : ''}
                          {o.label}
                        </h2>
                        {(byOpinion.get(o.index) ?? []).map((p) => (
                          <div key={p.id} id={p.anchor} className={p.isKey ? 'para key' : 'para'}>
                            <a className="para-num" href={`#${p.anchor}`} aria-label={paragraphLabel(p, opinionCount)}>
                              {p.number}
                            </a>
                            <p>{p.text}</p>
                          </div>
                        ))}
                      </section>
                    ))}
                    {paragraphs.length === 0 && <p className="empty">The text of this judgment is being prepared.</p>}
                  </div>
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
