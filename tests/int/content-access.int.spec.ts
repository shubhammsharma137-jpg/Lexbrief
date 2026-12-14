import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPublishedJudgment, getPublishedParagraph, getTrack, publishedSlugs } from '@/lib/content'

/**
 * R1 (D3): unpublished judgments, briefs, paragraphs and audio never reach a reader,
 * whichever door they knock on.
 */
let payload: Payload
const tag = `acc-${Date.now()}`
const ids: Record<string, number> = {}
const sys = { overrideAccess: true } as const

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const court = await payload.create({ collection: 'courts', data: { name: `Test Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })
  ids.court = court.id
  const mk = async (key: string, visibility: 'hidden' | 'published', status: 'ingested' | 'ai_draft' | 'verified') => {
    const j = await payload.create({
      collection: 'judgments',
      data: { title: `${key} ${tag}`, slug: `${key}-${tag}`, court: court.id, decisionDate: '2017-08-24', visibility },
      ...sys,
    })
    ids[key] = j.id
    await payload.create({ collection: 'paragraphs', data: { judgment: j.id, opinionIndex: 1, number: 1, anchor: 'x', text: `${key} paragraph` }, ...sys })
    await payload.create({ collection: 'briefs', data: { judgment: j.id, status, summary: `${key} summary` }, ...sys })
    await payload.create({ collection: 'audio-briefs', data: { judgment: j.id, url: 'https://example.test/a.mp3', durationSeconds: 120 }, ...sys })
  }
  await mk('hidden', 'hidden', 'verified')
  await mk('pubverified', 'published', 'verified')
  await mk('pubingested', 'published', 'ingested')
  await payload.create({
    collection: 'tracks',
    data: { title: `Track ${tag}`, slug: `track-${tag}`, items: [{ judgment: ids.hidden }, { judgment: ids.pubverified, note: 'kept' }] },
    ...sys,
  })
})

afterAll(async () => {
  const judgmentIds = [ids.hidden, ids.pubverified, ids.pubingested]
  await payload.delete({ collection: 'tracks', where: { slug: { equals: `track-${tag}` } }, ...sys })
  for (const c of ['audio-briefs', 'briefs', 'paragraphs'] as const) {
    await payload.delete({ collection: c, where: { judgment: { in: judgmentIds } }, ...sys })
  }
  await payload.delete({ collection: 'judgments', where: { slug: { like: tag } }, ...sys })
  await payload.delete({ collection: 'courts', where: { id: { equals: ids.court } }, ...sys })
})

describe('published-only access', () => {
  it('hides an unpublished judgment and everything under it from lib/content', async () => {
    expect(await getPublishedJudgment(`hidden-${tag}`)).toBeNull()
  })

  it('returns a published, verified judgment with its brief, paragraphs and audio', async () => {
    const b = await getPublishedJudgment(`pubverified-${tag}`)
    expect(b?.brief?.status).toBe('verified')
    expect(b?.outline).toEqual([{ index: 1, paragraphs: 1, firstPage: null }])
    expect(b?.audio?.durationSeconds).toBe(120)
  })

  it('serves one paragraph of a published judgment, and none of a hidden one', async () => {
    const para = await getPublishedParagraph(`pubverified-${tag}`, 'o1-p1')
    expect(para?.anchor).toBe('o1-p1')
    expect(para?.number).toBe(1)
    expect(await getPublishedParagraph(`hidden-${tag}`, 'o1-p1')).toBeNull()
    expect(await getPublishedParagraph(`pubverified-${tag}`, 'o1-p99')).toBeNull()
  })

  it('withholds a brief that is still ingested even on a published judgment', async () => {
    const b = await getPublishedJudgment(`pubingested-${tag}`)
    expect(b?.judgment).toBeTruthy()
    expect(b?.brief).toBeNull()
  })

  it('skips unpublished cases in a track', async () => {
    const t = await getTrack(`track-${tag}`)
    expect(t?.items.map((i) => i.judgment.id)).toEqual([ids.pubverified])
    expect(t?.items[0].note).toBe('kept')
  })

  it('leaves hidden judgments out of the sitemap list', async () => {
    const slugs = (await publishedSlugs()).map((s) => s.slug)
    expect(slugs).toContain(`pubverified-${tag}`)
    expect(slugs).not.toContain(`hidden-${tag}`)
  })

  it('applies the same rule to direct anonymous queries of every child collection', async () => {
    for (const collection of ['paragraphs', 'briefs', 'audio-briefs', 'opinions'] as const) {
      const res = await payload.find({ collection, where: { judgment: { equals: ids.hidden } }, overrideAccess: false })
      expect(res.docs, collection).toHaveLength(0)
    }
  })

  it('lets anyone file an error report but only staff read them', async () => {
    const r = await payload.create({ collection: 'error-reports', data: { judgment: ids.pubverified, message: 'typo in para 1' }, overrideAccess: false })
    expect(r.resolved).toBe(false)
    await expect(payload.find({ collection: 'error-reports', overrideAccess: false })).rejects.toThrow()
    await payload.delete({ collection: 'error-reports', id: r.id, ...sys })
  })
})
