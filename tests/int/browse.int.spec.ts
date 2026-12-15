import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { GET } from '@/app/api/browse/[kind]/route'
import { initialsOf } from '@/app/(frontend)/components/JudgeAvatar'
import {
  caseFiltersQuery,
  clearBrowseCache,
  findCases,
  getCourt,
  getJudge,
  getTopic,
  listJudges,
  listPlaylists,
  parseCaseFilters,
  searchCatalogue,
} from '@/lib/content/browse'

/**
 * The browse tabs and /api/browse: filters, counts and published-only (R1/D3).
 * Everything here is created under its own tag, so other test files' data never counts.
 */
let payload: Payload
const tag = `brw-${Date.now()}`
const sys = { overrideAccess: true } as const
const ids: Record<string, number> = {}
const judgmentIds: number[] = []

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const court = await payload.create({ collection: 'courts', data: { name: `Browse Court ${tag}`, shortName: 'BC', slug: `court-${tag}` }, ...sys })
  ids.court = court.id
  const judge = async (key: string, name: string) => (ids[key] = (await payload.create({ collection: 'judges', data: { name, court: court.id, slug: `${key}-${tag}` }, ...sys })).id)
  await judge('reddy', 'O. Chinnappa Reddy')
  await judge('desai', 'D.A. Desai')
  await judge('hiddenonly', 'H. Hiddenonly')
  ids.privacy = (await payload.create({ collection: 'subjects', data: { name: `Privacy ${tag}`, slug: `privacy-${tag}` }, ...sys })).id
  ids.unused = (await payload.create({ collection: 'subjects', data: { name: `Unused ${tag}`, slug: `unused-${tag}` }, ...sys })).id
  ids.act = (await payload.create({ collection: 'statutes', data: { title: `Browse Act ${tag}`, slug: `act-${tag}` }, ...sys })).id

  const mk = async (key: string, o: { date: string; visibility: 'hidden' | 'published'; bench: number[]; topics?: number[]; statutes?: number[]; status?: 'verified' | 'ai_draft'; audio?: boolean }) => {
    const j = await payload.create({
      collection: 'judgments',
      data: {
        title: `${key} v. State ${tag}`,
        slug: `${key}-${tag}`,
        court: court.id,
        decisionDate: o.date,
        visibility: o.visibility,
        bench: o.bench,
        subjects: o.topics ?? [],
        statutes: o.statutes ?? [],
        citations: [{ text: `(${o.date.slice(0, 4)}) 1 SCC ${judgmentIds.length + 100}`, reporter: 'SCC' }],
      },
      ...sys,
    })
    ids[key] = j.id
    judgmentIds.push(j.id)
    if (o.status) await payload.create({ collection: 'briefs', data: { judgment: j.id, status: o.status, summary: 's' }, ...sys })
    if (o.audio) await payload.create({ collection: 'audio-briefs', data: { judgment: j.id, language: 'hi', url: 'https://example.test/a.mp3', durationSeconds: 90 }, ...sys })
  }
  await mk('alpha', { date: '1978-01-25', visibility: 'published', bench: [ids.reddy, ids.desai], topics: [ids.privacy], statutes: [ids.act], status: 'verified', audio: true })
  await mk('bravo', { date: '1994-03-11', visibility: 'published', bench: [ids.reddy], status: 'ai_draft' })
  await mk('charlie', { date: '2017-08-24', visibility: 'published', bench: [ids.desai], topics: [ids.privacy] })
  await mk('hidden', { date: '2020-01-01', visibility: 'hidden', bench: [ids.hiddenonly, ids.reddy], topics: [ids.unused], status: 'verified', audio: true })

  await payload.create({
    collection: 'tracks',
    data: { title: `Privacy line ${tag}`, slug: `pl-${tag}`, subject: ids.privacy, items: [{ judgment: ids.hidden }, { judgment: ids.alpha }, { judgment: ids.charlie }] },
    ...sys,
  })
  await payload.create({ collection: 'tracks', data: { title: `Hidden only ${tag}`, slug: `plh-${tag}`, items: [{ judgment: ids.hidden }] }, ...sys })
  clearBrowseCache()
})

afterAll(async () => {
  await payload.delete({ collection: 'tracks', where: { slug: { like: tag } }, ...sys })
  for (const c of ['audio-briefs', 'briefs'] as const) await payload.delete({ collection: c, where: { judgment: { in: judgmentIds } }, ...sys })
  await payload.delete({ collection: 'judgments', where: { slug: { like: tag } }, ...sys })
  await payload.delete({ collection: 'judges', where: { slug: { like: tag } }, ...sys })
  await payload.delete({ collection: 'media', where: { alt: { like: tag } }, ...sys })
  for (const c of ['subjects', 'statutes', 'courts'] as const) await payload.delete({ collection: c, where: { slug: { like: tag } }, ...sys })
  clearBrowseCache()
})

const titles = (r: Awaited<ReturnType<typeof findCases>>) => r.cases.map((c) => c.title.split(' ')[0])
const court = `court-${tag}`

describe('cases', () => {
  it('lists only published cases, newest first', async () => {
    const r = await findCases({ court })
    expect(titles(r)).toEqual(['charlie', 'bravo', 'alpha'])
    expect(r.total).toBe(3)
  })

  it('filters by judge, topic, statute and year range', async () => {
    expect(titles(await findCases({ court, judge: `reddy-${tag}` }))).toEqual(['bravo', 'alpha'])
    expect(titles(await findCases({ court, topic: `privacy-${tag}` }))).toEqual(['charlie', 'alpha'])
    expect(titles(await findCases({ court, statute: `act-${tag}` }))).toEqual(['alpha'])
    expect(titles(await findCases({ court, yearFrom: 1990, yearTo: 2000 }))).toEqual(['bravo'])
  })

  it('filters to verified briefs and to cases with audio, from reader-visible records only', async () => {
    expect(titles(await findCases({ court, verified: true }))).toEqual(['alpha'])
    const audio = await findCases({ court, audio: true })
    expect(titles(audio)).toEqual(['alpha'])
    expect(audio.cases[0].audio).toEqual(['hi'])
    expect(audio.cases[0].status).toBe('verified')
  })

  it('searches title and citation, sorts and pages', async () => {
    expect(titles(await findCases({ court, q: 'BRAVO' }))).toEqual(['bravo'])
    expect(titles(await findCases({ court, q: '(1978) 1 SCC' }))).toEqual(['alpha'])
    expect(titles(await findCases({ court, sort: 'oldest' }))).toEqual(['alpha', 'bravo', 'charlie'])
    expect(titles(await findCases({ court, sort: 'title' }))).toEqual(['alpha', 'bravo', 'charlie'])
    const p2 = await findCases({ court, page: 2 }, 2)
    expect([p2.page, p2.pages, titles(p2)]).toEqual([2, 2, ['alpha']])
    // A page past the end shows the last page rather than nothing.
    expect((await findCases({ court, page: 9 }, 2)).page).toBe(2)
  })
})

describe('courts, judges, topics and playlists', () => {
  it('counts only published cases', async () => {
    expect(await getCourt(court)).toMatchObject({ cases: 3, judges: 2, from: 1978, to: 2017 })
    expect(await getJudge(`reddy-${tag}`)).toMatchObject({ cases: 2, from: 1978, to: 1994 })
    expect(await getTopic(`privacy-${tag}`)).toMatchObject({ cases: 2, playlists: 1 })
  })

  it('leaves out judges, topics and playlists that only have hidden cases', async () => {
    expect(await getJudge(`hiddenonly-${tag}`)).toBeNull()
    expect(await getTopic(`unused-${tag}`)).toBeNull()
    const lists = await listPlaylists({ q: tag })
    expect(lists.map((p) => [p.slug, p.cases, p.total])).toEqual([[`pl-${tag}`, 2, 3]])
  })

  it('finds judges by name and sorts them by surname or by number of cases', async () => {
    // By surname, as in a reporter's index: Desai before Reddy, initials ignored.
    expect((await listJudges({ court })).map((j) => j.slug)).toEqual([`desai-${tag}`, `reddy-${tag}`])
    expect((await listJudges({ court, q: 'chinnappa' })).map((j) => j.slug)).toEqual([`reddy-${tag}`])
    expect((await listJudges({ court, sort: 'cases' })).map((j) => j.cases)).toEqual([2, 2])
  })

  it('matches every kind of record for an "All" search', async () => {
    const hits = await searchCatalogue(tag)
    expect(hits.courts.map((c) => c.slug)).toEqual([court])
    expect((await searchCatalogue('O. Chinnappa Reddy')).judges.map((j) => j.slug)).toContain(`reddy-${tag}`)
    expect(hits.topics.map((t) => t.slug)).toEqual([`privacy-${tag}`])
    expect(hits.playlists.map((p) => p.slug)).toEqual([`pl-${tag}`])
  })
})

describe('filter parameters', () => {
  it('ignores malformed values instead of failing', () => {
    expect(parseCaseFilters({ court: 'Robert"); DROP', from: '19x', to: '3000', page: '-2', sort: 'random', verified: 'yes' })).toEqual({
      q: undefined,
      court: undefined,
      judge: undefined,
      topic: undefined,
      statute: undefined,
      yearFrom: undefined,
      yearTo: undefined,
      verified: undefined,
      audio: undefined,
      sort: undefined,
      page: undefined,
    })
  })

  it('writes the same filters back into a query string', () => {
    const f = parseCaseFilters(new URLSearchParams('topic=privacy&from=1970&to=1990&verified=1&sort=oldest&page=3'))
    expect(caseFiltersQuery(f)).toBe('?topic=privacy&from=1970&to=1990&verified=1&sort=oldest&page=3')
    expect(caseFiltersQuery(f, { page: 1, sort: 'newest' })).toBe('?topic=privacy&from=1970&to=1990&verified=1')
  })
})

describe('/api/browse', () => {
  const call = async (path: string) => {
    const [kind, query = ''] = path.split('?')
    const res = await GET(new Request(`http://localhost/api/browse/${kind}?${query}`), { params: Promise.resolve({ kind }) })
    return { status: res.status, body: await res.json() }
  }

  it('serves filtered cases by slug, without database ids', async () => {
    const { status, body } = await call(`cases?court=${court}&judge=reddy-${tag}&sort=oldest`)
    expect(status).toBe(200)
    expect(body.total).toBe(2)
    expect(body.cases.map((c: { slug: string }) => c.slug)).toEqual([`alpha-${tag}`, `bravo-${tag}`])
    expect(body.cases[0]).not.toHaveProperty('id')
  })

  it('serves one record by slug and 404s for unknown ones', async () => {
    expect((await call(`judges?slug=desai-${tag}`)).body.cases).toBe(2)
    expect((await call(`courts?slug=nope-${tag}`)).status).toBe(404)
    expect((await call('things')).status).toBe(404)
  })

  it('never lists a hidden judgment', async () => {
    const { body } = await call(`cases?court=${court}&limit=100`)
    expect(body.cases.map((c: { slug: string }) => c.slug)).not.toContain(`hidden-${tag}`)
  })
})

// A 1×1 PNG, enough for an upload.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

describe('judge portraits', () => {
  it('shows initials for a judge without a portrait', async () => {
    expect((await getJudge(`desai-${tag}`))?.portrait).toBeNull()
    expect(['O. Chinnappa Reddy', 'Y.V. Chandrachud', 'S. Murtaza Fazal Ali', 'Kania'].map(initialsOf)).toEqual(['OR', 'YC', 'SA', 'K'])
  })

  it('refuses a portrait without its credit, licence and source', async () => {
    const media = await payload.create({ collection: 'media', data: { alt: `Portrait ${tag}` }, file: { data: PNG, mimetype: 'image/png', name: `p-${tag}.png`, size: PNG.length }, ...sys })
    await expect(payload.update({ collection: 'judges', id: ids.desai, data: { portrait: media.id }, ...sys })).rejects.toThrow(/credit|licence|source/i)
    await payload.update({
      collection: 'judges',
      id: ids.desai,
      data: { portrait: media.id, portraitCredit: 'Photo: Test', portraitLicence: 'cc-by-sa-4.0', portraitSource: 'https://commons.wikimedia.org/wiki/File:Test.png' },
      ...sys,
    })
    const judge = await getJudge(`desai-${tag}`)
    expect(judge?.portrait).toMatchObject({ credit: 'Photo: Test', licence: 'cc-by-sa-4.0', alt: `Portrait ${tag}` })
    expect(judge?.portrait?.url).toMatch(/^\/api\/media\/file\/.+\.png$/)
  })
})
