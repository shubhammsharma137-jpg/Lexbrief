import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps, CollectionSlug } from 'payload'

import { BRIEF_STATUS_LABELS, type BriefStatus } from '@/lib/content/status'

const STATUS_CLASS: Record<BriefStatus, string> = {
  ingested: 'quiet',
  ai_draft: 'draft',
  in_review: 'waiting',
  verified: 'verified',
  flagged: 'error',
}

export function StatusTag({ status }: { status: BriefStatus }) {
  return <span className={`lb-status lb-status--${STATUS_CLASS[status]}`}>{BRIEF_STATUS_LABELS[status]}</span>
}

const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—'

const MODEL_NAMES: Record<string, string> = {
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  'claude-opus-5-5': 'Claude Opus 5.5',
  'claude-haiku-5-5': 'Claude Haiku 5.5',
}

const PROVIDER: Record<string, string> = { none: 'Off', selfHosted: 'Self-hosted', sarvam: 'Sarvam' }

/**
 * /admin: a worklist instead of Payload's grid of collection tiles. What needs a
 * reviewer first, then recent edits, then the state of the fetch and AI services,
 * then every collection as a plain list with counts.
 */
export async function Dashboard({ initPageResult }: AdminViewServerProps) {
  const { req, visibleEntities } = initPageResult
  if (!req.user) redirect('/admin/login')
  const payload = req.payload
  const as = { req, overrideAccess: false, depth: 0 } as const
  const isAdmin = (req.user as { role?: string }).role === 'admin'

  const [hidden, toReview, reports, recentBriefs, runs, audioFailed, audioQueued, settings] = await Promise.all([
    payload.find({ collection: 'judgments', where: { visibility: { equals: 'hidden' } }, sort: '-createdAt', limit: 6, ...as }),
    payload.find({ collection: 'briefs', where: { status: { in: ['ai_draft', 'in_review', 'flagged'] } }, sort: 'updatedAt', limit: 6, ...as }),
    payload.find({ collection: 'error-reports', where: { resolved: { not_equals: true } }, sort: '-createdAt', limit: 5, ...as }),
    payload.find({ collection: 'briefs', sort: '-updatedAt', limit: 6, ...as }),
    payload.find({ collection: 'fetch-runs', sort: '-startedAt', limit: 1, ...as }),
    payload.count({ collection: 'payload-jobs', where: { taskSlug: { equals: 'generateAudio' }, hasError: { equals: true } }, overrideAccess: true }),
    payload.count({ collection: 'payload-jobs', where: { taskSlug: { equals: 'generateAudio' }, completedAt: { exists: false }, hasError: { not_equals: true } }, overrideAccess: true }),
    payload.findGlobal({ slug: 'ai-settings', overrideAccess: true, depth: 0 }),
  ])
  const lastRun = runs.docs[0]

  const groups = new Map<string, { slug: CollectionSlug; label: string }[]>()
  for (const c of payload.config.collections) {
    if (!visibleEntities.collections.includes(c.slug) || c.admin?.hidden === true) continue
    const group = typeof c.admin?.group === 'string' ? c.admin.group : 'Other'
    const label = typeof c.labels?.plural === 'string' ? c.labels.plural : c.slug
    groups.set(group, [...(groups.get(group) ?? []), { slug: c.slug as CollectionSlug, label }])
  }
  const counts = new Map<string, number>()
  await Promise.all(
    [...groups.values()].flat().map(async ({ slug }) => {
      counts.set(slug, (await payload.count({ collection: slug, ...as }).catch(() => ({ totalDocs: 0 }))).totalDocs)
    }),
  )

  const stats = [
    { n: hidden.totalDocs, label: 'Waiting to be published', href: '/admin/review-queue#q-hidden' },
    { n: toReview.totalDocs, label: 'Briefs to review', href: '/admin/review-queue#q-briefs' },
    { n: reports.totalDocs, label: 'Reader error reports', href: '/admin/review-queue#q-reports' },
    { n: audioQueued.totalDocs, label: 'Audio being made', href: '/admin/collections/audio-briefs' },
    { n: audioFailed.totalDocs, label: 'Audio failed', href: '/admin/collections/payload-jobs' },
  ]

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })

  return (
    <>
      <Gutter className="lb-page">
        <header className="lb-head">
          <div>
            <p className="lb-eyebrow">{today}</p>
            <h1>Desk</h1>
          </div>
          <Link href="/admin/review-queue" className="btn btn--style-primary btn--size-medium" style={{ margin: 0 }}>
            Open the review queue
          </Link>
        </header>

        <nav className="lb-stats" aria-label="What needs attention">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className="lb-stat">
              <span className={`lb-stat-num${s.n === 0 ? ' is-zero' : ''}`}>{s.n}</span>
              <span className="lb-stat-label">{s.label}</span>
            </Link>
          ))}
        </nav>

        <div className="lb-grid">
          <div>
            <section className="lb-panel" aria-labelledby="d-waiting">
              <div className="lb-panel-head">
                <h2 id="d-waiting">Waiting to be published</h2>
                <Link href="/admin/review-queue#q-hidden">All {hidden.totalDocs}</Link>
              </div>
              {hidden.docs.length === 0 ? (
                <p className="lb-empty">No imported case is waiting. New Supreme Court judgments arrive with the daily fetch.</p>
              ) : (
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th>Case</th>
                      <th>Decided</th>
                      <th>Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hidden.docs.map((j) => {
                      const notes = (j.source?.importNotes ?? '').split('\n').filter((l) => l.trim()).length
                      return (
                        <tr key={j.id}>
                          <td>
                            <Link href={`/admin/collections/judgments/${j.id}`}>{j.title}</Link>
                          </td>
                          <td className="num">{j.decisionDate?.slice(0, 10)}</td>
                          <td>
                            {j.sensitive && <span className="lb-status lb-status--error">Sensitive</span>}{' '}
                            {notes > 0 ? (
                              <span className="lb-status lb-status--warning">
                                {notes} import {notes === 1 ? 'note' : 'notes'}
                              </span>
                            ) : (
                              !j.sensitive && <span className="lb-muted">Clean import</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </section>

            <section className="lb-panel" aria-labelledby="d-review">
              <div className="lb-panel-head">
                <h2 id="d-review">Briefs to review</h2>
                <Link href="/admin/collections/briefs?where[status][not_equals]=verified">All {toReview.totalDocs}</Link>
              </div>
              {toReview.docs.length === 0 ? (
                <p className="lb-empty">Every brief that has been drafted is verified.</p>
              ) : (
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th>Case</th>
                      <th>Status</th>
                      <th className="num">Waiting since</th>
                    </tr>
                  </thead>
                  <tbody>
                    {toReview.docs.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <Link href={`/admin/collections/briefs/${b.id}`}>{b.judgmentTitle ?? `Brief ${b.id}`}</Link>
                        </td>
                        <td>
                          <StatusTag status={b.status as BriefStatus} />
                        </td>
                        <td className="num">{when(b.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="lb-panel" aria-labelledby="d-reports">
              <div className="lb-panel-head">
                <h2 id="d-reports">Reader error reports</h2>
                <Link href="/admin/collections/error-reports?where[resolved][not_equals]=true">All {reports.totalDocs}</Link>
              </div>
              {reports.docs.length === 0 ? (
                <p className="lb-empty">No open reports.</p>
              ) : (
                <table className="lb-table">
                  <tbody>
                    {reports.docs.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <Link href={`/admin/collections/error-reports/${r.id}`}>{r.message.length > 110 ? `${r.message.slice(0, 110)}…` : r.message}</Link>
                          {r.anchor && <span className="lb-muted"> · {r.anchor}</span>}
                        </td>
                        <td className="num">{when(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="lb-panel" aria-labelledby="d-recent">
              <div className="lb-panel-head">
                <h2 id="d-recent">Recently edited briefs</h2>
                <Link href="/admin/collections/briefs">All briefs</Link>
              </div>
              {recentBriefs.docs.length === 0 ? (
                <p className="lb-empty">No briefs yet.</p>
              ) : (
                <table className="lb-table">
                  <tbody>
                    {recentBriefs.docs.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <Link href={`/admin/collections/briefs/${b.id}`}>{b.judgmentTitle ?? `Brief ${b.id}`}</Link>
                        </td>
                        <td>
                          <StatusTag status={b.status as BriefStatus} />
                        </td>
                        <td className="num">{when(b.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          <div>
            <section className="lb-panel" aria-labelledby="d-system">
              <div className="lb-panel-head">
                <h2 id="d-system">System</h2>
              </div>
              <div className="lb-panel-body">
                <dl className="lb-dl">
                  <dt>Daily fetch</dt>
                  <dd>
                    {lastRun ? (
                      <Link href={`/admin/collections/fetch-runs/${lastRun.id}`}>
                        {lastRun.summary}
                        <br />
                        <span className="lb-muted">{when(lastRun.startedAt)}</span>
                      </Link>
                    ) : (
                      <span className="lb-muted">Has not run yet</span>
                    )}
                  </dd>
                  <dt>Translation</dt>
                  <dd>
                    {PROVIDER[settings.translation?.provider ?? 'none']}
                    {settings.translation?.provider === 'sarvam' && !settings.translation?.apiKeyStored && <span className="lb-status lb-status--error"> No key</span>}
                  </dd>
                  <dt>Speech</dt>
                  <dd>
                    {PROVIDER[settings.speech?.provider ?? 'none']}
                    {settings.speech?.provider !== 'none' && settings.speech?.languages?.length ? (
                      <span className="lb-muted"> · {settings.speech.languages.join(', ').toUpperCase()}</span>
                    ) : null}
                    {settings.speech?.provider === 'sarvam' && !settings.speech?.apiKeyStored && <span className="lb-status lb-status--error"> No key</span>}
                  </dd>
                  <dt>AI drafting</dt>
                  <dd>
                    {settings.drafting?.provider !== 'anthropic' ? (
                      <span className="lb-muted">Off</span>
                    ) : (
                      <>
                        {MODEL_NAMES[settings.drafting.model ?? ''] ?? settings.drafting.model}
                        <span className="lb-muted"> · cap ₹{settings.drafting.dailyCapInr}/day</span>
                        {!settings.drafting.apiKeyStored && !process.env.ANTHROPIC_API_KEY && <span className="lb-status lb-status--error"> No key</span>}
                      </>
                    )}
                  </dd>
                </dl>
                {isAdmin && (
                  <p style={{ margin: '16px 0 0', fontSize: 14 }}>
                    <Link href="/admin/globals/ai-settings">Change AI services</Link>
                  </p>
                )}
              </div>
            </section>

            <section className="lb-panel" aria-labelledby="d-content">
              <div className="lb-panel-head">
                <h2 id="d-content">Everything</h2>
              </div>
              {[...groups.entries()].map(([group, items]) => (
                <div key={group}>
                  <h3 className="lb-group-title">{group}</h3>
                  <ul className="lb-links">
                    {items.map((c) => (
                      <li key={c.slug}>
                        <Link href={`/admin/collections/${c.slug}`}>{c.label}</Link>
                        <span className="num">{counts.get(c.slug)?.toLocaleString('en-IN') ?? 0}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </div>
        </div>
      </Gutter>
    </>
  )
}
