import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { usageReport } from '@/lib/events'

const DAY = 24 * 60 * 60 * 1000

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY)
}

function pct(n: number, of: number): string {
  return of === 0 ? '—' : `${Math.round((n / of) * 100)}%`
}

/**
 * /admin/usage-report: the memo's 2027-01-29 check, from consented first-party events.
 * Staff only; the numbers are totals, never one reader's trail.
 */
export async function UsageReport({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Fusage-report')

  const days = [7, 30, 90].includes(Number(searchParams?.days)) ? Number(searchParams?.days) : 30
  const r = await usageReport(daysAgo(days))

  const rows: [string, string, string][] = [
    ['Readers with events', String(r.readers), 'Signed-in readers who agreed to usage events'],
    ['Came back within a week', String(r.returnedWithinWeek), `${pct(r.returnedWithinWeek, r.readers)} of readers`],
    ['Cases finished', String(r.casesFinished), 'Reached the end of a brief after opening it'],
    ['Finished in under 10 minutes', String(r.finishedUnderTenMinutes), `${pct(r.finishedUnderTenMinutes, r.casesFinished)} of finished cases`],
    ['Median time to finish', r.medianMinutesToFinish === null ? '—' : `${r.medianMinutesToFinish} min`, 'First brief view to finish, per reader and case'],
  ]

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <h1 style={{ marginTop: 32 }}>Usage report</h1>
        <p>
          Last {days} days ·{' '}
          {[7, 30, 90].map((d, i) => (
            <span key={d}>
              {i > 0 && ' · '}
              {d === days ? <b>{d} days</b> : <a href={`/admin/usage-report?days=${d}`}>{d} days</a>}
            </span>
          ))}
        </p>
        <table style={{ borderCollapse: 'collapse', marginTop: 16, minWidth: 520 }}>
          <tbody>
            {rows.map(([label, value, note]) => (
              <tr key={label} style={{ borderTop: '1px solid var(--theme-elevation-150)' }}>
                <th scope="row" style={{ textAlign: 'left', padding: '10px 24px 10px 0', fontWeight: 500 }}>
                  {label}
                </th>
                <td style={{ padding: '10px 24px 10px 0', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{value}</td>
                <td style={{ padding: '10px 0', color: 'var(--theme-elevation-600)' }}>{note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ marginTop: 24, color: 'var(--theme-elevation-600)', maxWidth: '60ch' }}>
          The memo&rsquo;s check for 29 January 2027: do students come back within a week, and do they finish a case in
          under ten minutes? Only readers who agreed to usage events are counted.
        </p>
      </Gutter>
    </DefaultTemplate>
  )
}
