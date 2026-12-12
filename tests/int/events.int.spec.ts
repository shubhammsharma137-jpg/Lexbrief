import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { pool } from '@/lib/db'
import { getConsent, parseEvent, recordEvent, setConsent, usageReport } from '@/lib/events'

/** Eng review D15 proofs: no events without consent; the report query on fixture events. */
let payload: Payload
const tag = `ev${Date.now()}`
const r = (n: string) => `${n}-${tag}`
const readers = ['yes', 'no', 'undecided', 'a', 'b', 'c'].map(r)
const ids: Record<string, number> = {}
const sys = { overrideAccess: true } as const

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  for (const id of readers) await pool.query(`INSERT INTO reader (id, name, email, "emailVerified") VALUES ($1, $1, $2, false)`, [id, `${id}@lexbrief.test`])
  const court = await payload.create({ collection: 'courts', data: { name: `Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })
  ids.court = court.id
  for (const [key, visibility] of [
    ['open', 'published'],
    ['shut', 'hidden'],
  ] as const) {
    ids[key] = (
      await payload.create({ collection: 'judgments', data: { title: `${key} ${tag}`, slug: `${key}-${tag}`, court: court.id, decisionDate: '2017-08-24', visibility }, ...sys })
    ).id
  }
})

afterAll(async () => {
  await pool.query(`DELETE FROM reader WHERE id = ANY($1)`, [readers])
  await payload.delete({ collection: 'judgments', where: { id: { in: [ids.open, ids.shut] } }, ...sys })
  await payload.delete({ collection: 'courts', id: ids.court, ...sys })
})

const count = async (reader: string) => Number((await pool.query(`SELECT count(*) FROM reader_events WHERE reader_id = $1`, [reader])).rows[0].count)

describe('consent', () => {
  it('records nothing for a reader who has not decided or said no', async () => {
    expect(await recordEvent(r('undecided'), { kind: 'session_start' })).toBe(false)
    await setConsent(r('no'), false)
    expect(await recordEvent(r('no'), { kind: 'brief_view', judgmentId: ids.open })).toBe(false)
    expect(await count(r('undecided'))).toBe(0)
    expect(await count(r('no'))).toBe(0)
  })

  it('records for a reader who agreed, but never for a hidden case', async () => {
    await setConsent(r('yes'), true)
    expect((await getConsent(r('yes')))?.usageEvents).toBe(true)
    expect(await recordEvent(r('yes'), { kind: 'brief_view', judgmentId: ids.open })).toBe(true)
    expect(await recordEvent(r('yes'), { kind: 'brief_view', judgmentId: ids.shut })).toBe(false)
    expect(await count(r('yes'))).toBe(1)
  })

  it('withdrawing consent deletes what was recorded', async () => {
    await setConsent(r('yes'), false)
    expect(await count(r('yes'))).toBe(0)
  })
})

describe('parseEvent', () => {
  it('accepts known kinds and drops bad fields', () => {
    expect(parseEvent({ kind: 'paragraph_view', judgmentId: 4, anchor: 'o1-p185' })).toEqual({ kind: 'paragraph_view', judgmentId: 4, anchor: 'o1-p185', value: null })
    expect(parseEvent({ kind: 'paragraph_view', judgmentId: -1, anchor: '<x>' })).toMatchObject({ judgmentId: null, anchor: null })
    expect(parseEvent({ kind: 'delete_everything' })).toBeNull()
    expect(parseEvent('session_start')).toBeNull()
  })
})

describe('usage report', () => {
  it('counts returns within a week and cases finished under ten minutes', async () => {
    const base = new Date('2099-03-01T09:00:00Z').getTime()
    const at = (days: number, minutes = 0) => new Date(base + days * 86_400_000 + minutes * 60_000)
    const rows: [string, string, number | null, Date][] = [
      // a: back on day 3, finished the case in 8 minutes
      [r('a'), 'session_start', null, at(0)],
      [r('a'), 'brief_view', ids.open, at(0, 1)],
      [r('a'), 'case_finished', ids.open, at(0, 9)],
      [r('a'), 'session_start', null, at(3)],
      // b: back only on day 9 (too late), finished in 25 minutes
      [r('b'), 'session_start', null, at(0)],
      [r('b'), 'brief_view', ids.open, at(0, 2)],
      [r('b'), 'case_finished', ids.open, at(0, 27)],
      [r('b'), 'session_start', null, at(9)],
      // c: one visit, opened but never finished; a second start the same day is not a return
      [r('c'), 'session_start', null, at(1)],
      [r('c'), 'session_start', null, at(1, 30)],
      [r('c'), 'brief_view', ids.open, at(1, 31)],
    ]
    for (const [reader, kind, judgment, created] of rows)
      await pool.query(`INSERT INTO reader_events (reader_id, kind, judgment_id, created_at) VALUES ($1, $2, $3, $4)`, [reader, kind, judgment, created])

    expect(await usageReport(new Date(base - 86_400_000))).toEqual({
      since: new Date(base - 86_400_000),
      readers: 3,
      returnedWithinWeek: 1,
      casesFinished: 2,
      finishedUnderTenMinutes: 1,
      medianMinutesToFinish: 16.5,
    })
  })
})
