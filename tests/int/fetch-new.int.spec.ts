import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { fetchNewJudgments, parseListing, type MirrorObject } from '@/lib/import/fetch-new'
import { importJudgment } from '@/lib/import/run'

/**
 * The daily fetch picks only recent, unknown judgments, respects the per-run limit,
 * logs the run, and drafts nothing (D10). The mirror and the importer are stubbed, so
 * this runs offline.
 */
let payload: Payload
const tag = `fetch${Date.now()}`
const now = new Date('2099-06-15T01:30:00Z')
const day = (d: number) => new Date(now.getTime() - d * 86_400_000)
const p = (n: string) => `2099_1_${n}_${tag}`
const created: number[] = []
const sys = { overrideAccess: true } as const

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const court = await payload.create({ collection: 'courts', data: { name: `Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })
  created.push(court.id)
  const known = await payload.create({
    collection: 'judgments',
    data: { title: `Known ${tag}`, slug: `known-${tag}`, court: court.id, decisionDate: '2099-06-01', visibility: 'published', source: { dataPath: p('known') } },
    ...sys,
  })
  created.push(known.id)
})

afterAll(async () => {
  const [court, known] = created
  await payload.delete({ collection: 'judgments', id: known, ...sys })
  await payload.delete({ collection: 'courts', id: court, ...sys })
  await payload.delete({ collection: 'fetch-runs', where: { startedAt: { equals: now.toISOString() } }, ...sys })
})

describe('parseListing', () => {
  it('reads keys, dates and the continuation token', () => {
    const xml = `<ListBucketResult><IsTruncated>true</IsTruncated><NextContinuationToken>abc=</NextContinuationToken>
      <Contents><Key>metadata/json/year=2026/2026_10_118_131.json</Key><LastModified>2026-10-17T18:40:08.000Z</LastModified></Contents>
      <Contents><Key>metadata/json/year=2026/readme.txt</Key><LastModified>2026-10-17T18:40:08.000Z</LastModified></Contents>
    </ListBucketResult>`
    expect(parseListing(xml)).toEqual({ objects: [{ dataPath: '2026_10_118_131', lastModified: new Date('2026-10-17T18:40:08.000Z') }], next: 'abc=' })
    expect(parseListing('<IsTruncated>false</IsTruncated>').next).toBeNull()
  })
})

describe('fetchNewJudgments', () => {
  it('imports only recent unknown judgments, newest first, up to the limit, and logs the run', async () => {
    const mirror: MirrorObject[] = [
      { dataPath: p('known'), lastModified: day(1) },
      { dataPath: p('old'), lastModified: day(40) },
      { dataPath: p('a'), lastModified: day(1) },
      { dataPath: p('b'), lastModified: day(2) },
      { dataPath: p('c'), lastModified: day(3) },
      { dataPath: p('bad'), lastModified: day(0.5) },
    ]
    const asked: string[] = []
    // Other test files create briefs in parallel, so count only briefs for this run's cases.
    const ours = { judgmentTitle: { like: tag } }

    const r = await fetchNewJudgments(payload, {
      now,
      lookbackDays: 14,
      limit: 3,
      list: async (year) => (year === 2099 ? mirror : []),
      importOne: async (_p, path) => {
        asked.push(path)
        if (path.includes('bad')) throw new Error('no paragraphs found')
        return { title: path }
      },
    })

    expect(asked).toEqual([p('bad'), p('a'), p('b')])
    expect(r).toMatchObject({ found: 4, imported: [p('a'), p('b')], failed: [p('bad')], deferred: 1 })
    const run = await payload.findByID({ collection: 'fetch-runs', id: r.runId, ...sys })
    expect(run).toMatchObject({ summary: '2 imported, 1 failed, 1 deferred', found: 4, imported: 2, failed: 1, deferred: 1 })
    expect(run.log).toContain('FAILED no paragraphs found')
    // D10: a fetch drafts nothing.
    expect((await payload.count({ collection: 'briefs', where: ours, ...sys })).totalDocs).toBe(0)
  })

  it('logs a quiet day', async () => {
    const r = await fetchNewJudgments(payload, { now, list: async () => [], importOne: async () => ({ title: 'x' }) })
    expect(r.found).toBe(0)
    expect((await payload.findByID({ collection: 'fetch-runs', id: r.runId, ...sys })).summary).toBe('Nothing new on the mirror')
  })
})

describe('importJudgment', () => {
  it('refuses to replace the paragraphs of a published judgment (OV-10)', async () => {
    await expect(importJudgment(payload, p('known'))).rejects.toThrow(/already published/)
  })
})
