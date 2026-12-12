import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { looksLikeCitation, lookupCitation, normaliseCitation, searchPublished } from '@/lib/content/search'

/** Search is raw SQL, so it must enforce R1 itself: hidden judgments never appear. */
let payload: Payload
const tag = `srch${Date.now()}`
const word = `zyx${Date.now().toString(36)}` // a word no real judgment contains
const ids: number[] = []
const sys = { overrideAccess: true } as const

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const court = await payload.create({ collection: 'courts', data: { name: `Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })
  for (const [key, visibility, cite] of [
    ['open', 'published', `(2099) 7 SCC ${tag.length}01`],
    ['shut', 'hidden', `(2099) 7 SCC ${tag.length}02`],
  ] as const) {
    const j = await payload.create({
      collection: 'judgments',
      data: { title: `${key} ${tag}`, slug: `${key}-${tag}`, court: court.id, decisionDate: '2099-01-01', visibility, citations: [{ text: cite, reporter: 'SCC' }] },
      ...sys,
    })
    ids.push(j.id)
    await payload.create({ collection: 'paragraphs', data: { judgment: j.id, opinionIndex: 1, number: 1, anchor: 'x', text: `The doctrine of ${word} applies to ${key}.` }, ...sys })
  }
  ids.push(court.id)
})

afterAll(async () => {
  const [a, b, court] = ids
  await payload.delete({ collection: 'paragraphs', where: { judgment: { in: [a, b] } }, ...sys })
  await payload.delete({ collection: 'judgments', where: { id: { in: [a, b] } }, ...sys })
  await payload.delete({ collection: 'courts', id: court, ...sys })
})

describe('searchPublished', () => {
  it('finds published judgments and never hidden ones', async () => {
    const hits = await searchPublished(word)
    expect(hits.map((h) => h.slug)).toEqual([`open-${tag}`])
    expect(hits[0].anchor).toBe('o1-p1')
    expect(hits[0].snippet).toContain(`\u0001${word}\u0002`)
  })

  it('returns nothing for an empty query', async () => {
    expect(await searchPublished('   ')).toEqual([])
  })
})

describe('citation lookup', () => {
  it('normalises spacing, brackets and case', () => {
    expect(normaliseCitation('(2017) 10 SCC 1')).toBe(normaliseCitation('2017 10 scc 1'))
    expect(normaliseCitation('[2017] 10 S.C.R. 569')).toBe(normaliseCitation('2017 10 SCR 569'))
  })

  it('recognises citations but not ordinary queries', () => {
    expect(looksLikeCitation('(1978) 1 SCC 248')).toBe(true)
    expect(looksLikeCitation('AIR 1950 SC 27')).toBe(true)
    expect(looksLikeCitation('2017 INSC 801')).toBe(true)
    expect(looksLikeCitation('right to privacy')).toBe(false)
  })

  it('resolves only published judgments', async () => {
    expect((await lookupCitation(`2099 7 scc ${tag.length}01`))?.slug).toBe(`open-${tag}`)
    expect(await lookupCitation(`(2099) 7 SCC ${tag.length}02`)).toBeNull()
  })
})
