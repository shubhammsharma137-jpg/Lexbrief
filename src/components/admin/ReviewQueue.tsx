import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { getAiConfig } from '@/lib/ai/config'
import { BRIEF_STATUS_LABELS, type BriefStatus } from '@/lib/content/status'
import type { Brief, ErrorReport, Judgment } from '@/payload-types'

const cell = { padding: '8px 20px 8px 0', verticalAlign: 'top' } as const
const muted = { color: 'var(--theme-elevation-600)' } as const

function noteLines(notes?: string | null): string[] {
  return (notes ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
}

/**
 * /admin/review-queue: what is waiting for a reviewer, oldest first.
 * 1. Imported cases still hidden (R1): check the text and the import notes, then publish.
 * 2. Briefs on published cases that are not yet Verified.
 * 3. Error reports from readers that nobody has resolved.
 */
export async function ReviewQueue({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Freview-queue')
  const payload = req.payload
  const as = { req, overrideAccess: false, depth: 0 } as const

  const [hidden, briefs, reports, runs] = await Promise.all([
    payload.find({ collection: 'judgments', where: { visibility: { equals: 'hidden' } }, sort: 'createdAt', limit: 100, ...as }),
    payload.find({ collection: 'briefs', where: { status: { not_in: ['verified'] } }, sort: 'updatedAt', limit: 200, ...as }),
    payload.find({ collection: 'error-reports', where: { resolved: { not_equals: true } }, sort: 'createdAt', limit: 100, ...as }),
    payload.find({ collection: 'fetch-runs', sort: '-startedAt', limit: 1, ...as }),
  ])
  const lastRun = runs.docs[0]

  const briefByJudgment = new Map<number, Brief>()
  for (const b of briefs.docs) briefByJudgment.set(typeof b.judgment === 'object' ? b.judgment.id : b.judgment, b)
  const hiddenIds = new Set(hidden.docs.map((j) => j.id))
  const publishedBriefs = briefs.docs.filter((b) => !hiddenIds.has(typeof b.judgment === 'object' ? b.judgment.id : b.judgment))
  const titleOf = new Map<number, string>()
  if (reports.docs.length) {
    const ids = [...new Set(reports.docs.map((r) => (typeof r.judgment === 'object' ? r.judgment.id : r.judgment)))]
    const js = await payload.find({ collection: 'judgments', where: { id: { in: ids } }, limit: ids.length, ...as })
    for (const j of js.docs) titleOf.set(j.id, j.title)
  }
  const ai = (await getAiConfig(payload)).drafting
  const drafting = ai.enabled && Boolean(ai.apiKey)

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <h1 style={{ marginTop: 32 }}>Review queue</h1>
        <p style={muted}>
          Nothing reaches readers until a reviewer publishes it. AI drafting is{' '}
          {drafting ? 'on: open a judgment and choose Draft with AI' : 'off until it is turned on, with a key, in Settings → AI services'}.
        </p>
        <p style={muted}>
          Daily fetch:{' '}
          {lastRun ? (
            <Link href={`/admin/collections/fetch-runs/${lastRun.id}`}>
              {lastRun.summary} ({new Date(lastRun.startedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC)
            </Link>
          ) : (
            'has not run yet'
          )}
        </p>

        <section aria-labelledby="q-hidden" style={{ marginTop: 32 }}>
          <h2 id="q-hidden">Waiting to be published ({hidden.totalDocs})</h2>
          {hidden.docs.length === 0 ? (
            <p style={muted}>No imported case is waiting.</p>
          ) : (
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr style={{ textAlign: 'left' }}>
                  <th style={cell}>Case</th>
                  <th style={cell}>Brief</th>
                  <th style={cell}>Check before publishing</th>
                </tr>
              </thead>
              <tbody>
                {hidden.docs.map((j: Judgment) => {
                  const b = briefByJudgment.get(j.id)
                  const notes = noteLines(j.source?.importNotes)
                  return (
                    <tr key={j.id} style={{ borderTop: '1px solid var(--theme-elevation-150)' }}>
                      <td style={cell}>
                        <Link href={`/admin/collections/judgments/${j.id}`}>{j.title}</Link>
                        <div style={muted}>{j.decisionDate?.slice(0, 10)}</div>
                      </td>
                      <td style={cell}>{b ? BRIEF_STATUS_LABELS[b.status as BriefStatus] : 'None'}</td>
                      <td style={cell}>
                        {j.sensitive && <div><b>Sensitive:</b> check masking before publishing.</div>}
                        {notes.length === 0 ? <span style={muted}>No import notes.</span> : notes.map((n, i) => <div key={i}>{n}</div>)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>

        <section aria-labelledby="q-briefs" style={{ marginTop: 40 }}>
          <h2 id="q-briefs">Briefs not yet verified ({publishedBriefs.length})</h2>
          {publishedBriefs.length === 0 ? (
            <p style={muted}>Every published brief is verified.</p>
          ) : (
            <ul>
              {publishedBriefs.map((b) => (
                <li key={b.id} style={{ marginBottom: 6 }}>
                  <Link href={`/admin/collections/briefs/${b.id}`}>{b.judgmentTitle ?? `Brief ${b.id}`}</Link>{' '}
                  <span style={muted}>· {BRIEF_STATUS_LABELS[b.status as BriefStatus]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="q-reports" style={{ marginTop: 40, marginBottom: 48 }}>
          <h2 id="q-reports">Error reports from readers ({reports.totalDocs})</h2>
          {reports.docs.length === 0 ? (
            <p style={muted}>No open reports.</p>
          ) : (
            <ul>
              {reports.docs.map((r: ErrorReport) => {
                const jid = typeof r.judgment === 'object' ? r.judgment.id : r.judgment
                return (
                  <li key={r.id} style={{ marginBottom: 10 }}>
                    <Link href={`/admin/collections/error-reports/${r.id}`}>{titleOf.get(jid) ?? `Case ${jid}`}</Link>
                    {r.anchor && <span style={muted}> · {r.anchor}</span>}
                    <div>{r.message}</div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </Gutter>
    </DefaultTemplate>
  )
}
