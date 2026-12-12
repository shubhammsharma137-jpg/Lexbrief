/**
 * First-party usage events (eng review D15). Signed-in readers only, and only after
 * they agree in the consent prompt: recordEvent inserts through a SELECT on the
 * consent row, so without a "yes" nothing is written, whoever calls it.
 * Nothing here goes to a third party.
 */
import { pool } from '@/lib/db'

/** Bump when the privacy notice changes in a way readers should re-decide on. */
export const NOTICE_VERSION = '2026-12-12'

export const EVENT_KINDS = ['session_start', 'brief_view', 'paragraph_view', 'audio_progress', 'case_finished'] as const
export type EventKind = (typeof EVENT_KINDS)[number]
export type EventInput = { kind: EventKind; judgmentId?: number | null; anchor?: string | null; value?: number | null }

export type Consent = { usageEvents: boolean; noticeVersion: string; decidedAt: Date }

export async function getConsent(readerId: string): Promise<Consent | null> {
  const r = await pool.query(`SELECT usage_events, notice_version, decided_at FROM reader_consent WHERE reader_id = $1`, [readerId])
  const x = r.rows[0]
  return x ? { usageEvents: x.usage_events, noticeVersion: x.notice_version, decidedAt: x.decided_at } : null
}

/** Saying no also deletes any events already recorded for this reader. */
export async function setConsent(readerId: string, usageEvents: boolean): Promise<void> {
  await pool.query(
    `INSERT INTO reader_consent (reader_id, usage_events, notice_version) VALUES ($1, $2, $3)
     ON CONFLICT (reader_id) DO UPDATE SET usage_events = $2, notice_version = $3, decided_at = now()`,
    [readerId, usageEvents, NOTICE_VERSION],
  )
  if (!usageEvents) await pool.query(`DELETE FROM reader_events WHERE reader_id = $1`, [readerId])
}

export function parseEvent(raw: unknown): EventInput | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!EVENT_KINDS.includes(o.kind as EventKind)) return null
  const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : null)
  const anchor = typeof o.anchor === 'string' && /^o\d{1,2}-p\d{1,4}$/.test(o.anchor) ? o.anchor : null
  return { kind: o.kind as EventKind, judgmentId: int(o.judgmentId, 2_147_483_647), anchor, value: int(o.value, 100_000) }
}

/** Returns true when a row was written (the reader has consented). */
export async function recordEvent(readerId: string, e: EventInput): Promise<boolean> {
  const r = await pool.query(
    `INSERT INTO reader_events (reader_id, kind, judgment_id, anchor, value)
     SELECT $1, $2, $3, $4, $5
       FROM reader_consent c
      WHERE c.reader_id = $1 AND c.usage_events
        AND ($3::integer IS NULL OR EXISTS (SELECT 1 FROM judgments j WHERE j.id = $3 AND j.visibility = 'published'))`,
    [readerId, e.kind, e.judgmentId ?? null, e.anchor ?? null, e.value ?? null],
  )
  return r.rowCount === 1
}

export type UsageReport = {
  since: Date
  readers: number
  returnedWithinWeek: number
  casesFinished: number
  finishedUnderTenMinutes: number
  medianMinutesToFinish: number | null
}

/**
 * The 2027-01-29 check from the memo: do readers come back within a week, and do they
 * finish a case in under ten minutes?
 * - Returned: a session_start on a later day, at most 7 days after the reader's first.
 * - Time to finish: from the reader's first brief_view of a case to their first
 *   case_finished for it.
 */
export async function usageReport(since: Date): Promise<UsageReport> {
  const r = await pool.query(
    `WITH ev AS (SELECT * FROM reader_events WHERE created_at >= $1),
     firsts AS (SELECT reader_id, min(created_at) AS first_at FROM ev WHERE kind = 'session_start' GROUP BY reader_id),
     returned AS (
       SELECT DISTINCT f.reader_id FROM firsts f JOIN ev e ON e.reader_id = f.reader_id AND e.kind = 'session_start'
        WHERE e.created_at::date > f.first_at::date AND e.created_at <= f.first_at + interval '7 days'),
     finishes AS (
       SELECT fin.reader_id, fin.judgment_id,
              extract(epoch FROM fin.done - v.started) / 60 AS minutes
         FROM (SELECT reader_id, judgment_id, min(created_at) AS done FROM ev WHERE kind = 'case_finished' GROUP BY 1, 2) fin
         JOIN (SELECT reader_id, judgment_id, min(created_at) AS started FROM ev WHERE kind = 'brief_view' GROUP BY 1, 2) v
           ON v.reader_id = fin.reader_id AND v.judgment_id = fin.judgment_id AND v.started <= fin.done)
     SELECT (SELECT count(DISTINCT reader_id) FROM ev) AS readers,
            (SELECT count(*) FROM returned) AS returned,
            (SELECT count(*) FROM finishes) AS finished,
            (SELECT count(*) FROM finishes WHERE minutes < 10) AS under_ten,
            (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY minutes) FROM finishes) AS median`,
    [since],
  )
  const x = r.rows[0]
  return {
    since,
    readers: Number(x.readers),
    returnedWithinWeek: Number(x.returned),
    casesFinished: Number(x.finished),
    finishedUnderTenMinutes: Number(x.under_ten),
    medianMinutesToFinish: x.median === null ? null : Math.round(Number(x.median) * 10) / 10,
  }
}
