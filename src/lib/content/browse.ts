/**
 * Browse data for the Courts, Judges, Cases, Playlists and Topics tabs and /api/browse.
 *
 * Like the rest of src/lib/content, every query runs with overrideAccess: false and no
 * user, so only published judgments (and their reader-visible briefs and audio) count.
 * The pages read one in-memory index built from a handful of queries. Each request first
 * reads a fingerprint (count and latest update of every collection the index uses) and
 * rebuilds only when it changed, so a case a reviewer publishes is listed at once. That
 * suits the corpus while it is reviewer-published (hundreds to a few thousand cases);
 * past about 20,000 cases, move the counts to SQL aggregates.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import type { BriefStatus } from './status'
import { primaryCitation } from './format'

const reader = { overrideAccess: false } as const
const SOURCES = ['judgments', 'courts', 'judges', 'subjects', 'statutes', 'tracks', 'briefs', 'audio-briefs', 'opinions', 'media'] as const

export const SORTS = ['newest', 'oldest', 'title'] as const
export type CaseSort = (typeof SORTS)[number]

export type Ref = { slug: string; name: string }

export type CaseCard = {
  id: number
  slug: string
  title: string
  citation: string | null
  decisionDate: string
  year: number
  court: Ref | null
  bench: Ref[]
  topics: Ref[]
  statutes: Ref[]
  status: BriefStatus | null
  audio: string[]
}

export type CourtSummary = Ref & { shortName: string; cases: number; judges: number; from: number | null; to: number | null }
/** A portrait staff have added with its credit and licence; without one, readers see initials. */
export type Portrait = { url: string; alt: string; credit: string; licence: string; source: string; width: number | null; height: number | null }
export type JudgeSummary = Ref & { court: Ref | null; cases: number; wrote: number; from: number | null; to: number | null; portrait: Portrait | null }
export type TopicSummary = Ref & { description: string | null; cases: number; playlists: number }
export type PlaylistSummary = Ref & { description: string | null; topic: Ref | null; cases: number; total: number; from: number | null; to: number | null }
export type StatuteSummary = Ref & { cases: number }

type Index = {
  cases: CaseCard[]
  courts: CourtSummary[]
  judges: JudgeSummary[]
  topics: TopicSummary[]
  playlists: (PlaylistSummary & { caseIds: number[] })[]
  statutes: StatuteSummary[]
  /** judge slug -> ids of published judgments with an opinion they wrote */
  authored: Map<string, Set<number>>
}

let cache: { fingerprint: string; index: Promise<Index> } | null = null

/** Drop the cached index (tests). */
export function clearBrowseCache() {
  cache = null
}

/** Count and latest update of each source, as readers see them: changes whenever the index would. */
async function fingerprint(): Promise<string> {
  const p = await getPayload({ config: await config })
  const parts = await Promise.all(
    SOURCES.map(async (collection) => {
      const r = await p.find({ collection, sort: '-updatedAt', limit: 1, depth: 0, select: { updatedAt: true } as never, ...reader })
      return `${r.totalDocs}:${(r.docs[0] as { updatedAt?: string } | undefined)?.updatedAt ?? ''}`
    }),
  )
  return parts.join('|')
}

async function getIndex(): Promise<Index> {
  const fp = await fingerprint()
  if (cache && cache.fingerprint === fp) return cache.index
  const index = buildIndex()
  cache = { fingerprint: fp, index }
  index.catch(() => {
    if (cache?.index === index) cache = null
  })
  return index
}

const idOf = (v: unknown): number | null =>
  typeof v === 'number' ? v : v && typeof v === 'object' && 'id' in v ? (v as { id: number }).id : null

function span(years: number[]): { from: number | null; to: number | null } {
  if (years.length === 0) return { from: null, to: null }
  return { from: Math.min(...years), to: Math.max(...years) }
}

async function buildIndex(): Promise<Index> {
  const p = await getPayload({ config: await config })
  const all = { depth: 0, pagination: false, ...reader } as const
  const [judgments, courts, judges, subjects, statutes, tracks, briefs, audio, opinions] = await Promise.all([
    p.find({
      collection: 'judgments',
      ...all,
      select: { slug: true, title: true, citations: true, decisionDate: true, court: true, bench: true, subjects: true, statutes: true },
    }),
    p.find({ collection: 'courts', ...all }),
    p.find({ collection: 'judges', ...all, depth: 1 }),
    p.find({ collection: 'subjects', ...all }),
    p.find({ collection: 'statutes', ...all }),
    p.find({ collection: 'tracks', ...all }),
    p.find({ collection: 'briefs', ...all, select: { judgment: true, status: true } }),
    p.find({ collection: 'audio-briefs', ...all, select: { judgment: true, language: true } }),
    p.find({ collection: 'opinions', ...all, select: { judgment: true, authors: true } }),
  ])

  const courtById = new Map(courts.docs.map((c) => [c.id, c]))
  const judgeById = new Map(judges.docs.map((j) => [j.id, j]))
  const topicById = new Map(subjects.docs.map((s) => [s.id, s]))
  const statuteById = new Map(statutes.docs.map((s) => [s.id, s]))
  const statusById = new Map(briefs.docs.map((b) => [idOf(b.judgment), b.status]))
  const audioById = new Map<number, string[]>()
  for (const a of audio.docs) {
    const id = idOf(a.judgment)
    if (id !== null) audioById.set(id, [...(audioById.get(id) ?? []), a.language])
  }

  const ref = <T extends { slug: string }>(doc: T | undefined, name: (d: T) => string): Ref | null =>
    doc ? { slug: doc.slug, name: name(doc) } : null
  const refs = <T extends { slug: string }>(ids: unknown[] | null | undefined, map: Map<number, T>, name: (d: T) => string): Ref[] =>
    (ids ?? []).map((v) => ref(map.get(idOf(v) ?? -1), name)).filter((r): r is Ref => r !== null)

  const cases: CaseCard[] = judgments.docs.map((j) => ({
    id: j.id,
    slug: j.slug,
    title: j.title,
    citation: primaryCitation(j),
    decisionDate: j.decisionDate,
    year: new Date(j.decisionDate).getUTCFullYear(),
    court: ref(courtById.get(idOf(j.court) ?? -1), (c) => c.name),
    bench: refs(j.bench, judgeById, (d) => d.name),
    topics: refs(j.subjects, topicById, (d) => d.name),
    statutes: refs(j.statutes, statuteById, (d) => d.title),
    status: statusById.get(j.id) ?? null,
    audio: audioById.get(j.id) ?? [],
  }))
  const caseById = new Map(cases.map((c) => [c.id, c]))

  const authored = new Map<string, Set<number>>()
  for (const o of opinions.docs) {
    const jid = idOf(o.judgment)
    if (jid === null || !caseById.has(jid)) continue
    for (const a of o.authors ?? []) {
      const judge = judgeById.get(idOf(a) ?? -1)
      if (judge) authored.set(judge.slug, (authored.get(judge.slug) ?? new Set()).add(jid))
    }
  }

  const courtList: CourtSummary[] = courts.docs
    .map((c) => {
      const mine = cases.filter((k) => k.court?.slug === c.slug)
      return {
        slug: c.slug,
        name: c.name,
        shortName: c.shortName,
        cases: mine.length,
        judges: new Set(mine.flatMap((k) => k.bench.map((b) => b.slug))).size,
        ...span(mine.map((k) => k.year)),
      }
    })
    .filter((c) => c.cases > 0)
    .sort((a, b) => b.cases - a.cases || a.name.localeCompare(b.name))

  const judgeList: JudgeSummary[] = judges.docs
    .map((j) => {
      const mine = cases.filter((k) => k.bench.some((b) => b.slug === j.slug))
      return {
        slug: j.slug,
        name: j.name,
        court: ref(courtById.get(idOf(j.court) ?? -1), (c) => c.name),
        cases: mine.length,
        wrote: authored.get(j.slug)?.size ?? 0,
        ...span(mine.map((k) => k.year)),
        portrait: portraitOf(j),
      }
    })
    .filter((j) => j.cases > 0)
    .sort((a, b) => sortableName(a.name).localeCompare(sortableName(b.name)))

  const playlists = tracks.docs.map((t) => {
    const ids = (t.items ?? []).map((i) => idOf(i.judgment)).filter((id): id is number => id !== null)
    const published = ids.filter((id) => caseById.has(id))
    return {
      slug: t.slug,
      name: t.title,
      description: t.description ?? null,
      topic: ref(topicById.get(idOf(t.subject) ?? -1), (d) => d.name),
      cases: published.length,
      total: ids.length,
      caseIds: published,
      ...span(published.map((id) => caseById.get(id)!.year)),
    }
  })

  const topicList: TopicSummary[] = subjects.docs
    .map((s) => ({
      slug: s.slug,
      name: s.name,
      description: s.description ?? null,
      cases: cases.filter((k) => k.topics.some((t) => t.slug === s.slug)).length,
      playlists: playlists.filter((pl) => pl.topic?.slug === s.slug && pl.cases > 0).length,
    }))
    .filter((t) => t.cases > 0 || t.playlists > 0)
    .sort((a, b) => b.cases - a.cases || a.name.localeCompare(b.name))

  const statuteList: StatuteSummary[] = statutes.docs
    .map((s) => ({ slug: s.slug, name: s.title, cases: cases.filter((k) => k.statutes.some((x) => x.slug === s.slug)).length }))
    .filter((s) => s.cases > 0)
    .sort((a, b) => a.name.localeCompare(b.name))

  return { cases, courts: courtList, judges: judgeList, topics: topicList, playlists, statutes: statuteList, authored }
}

function portraitOf(j: { name: string; portrait?: unknown; portraitCredit?: string | null; portraitLicence?: string | null; portraitSource?: string | null }): Portrait | null {
  const m = j.portrait as { url?: string | null; alt?: string; width?: number | null; height?: number | null } | null | undefined
  // A portrait shows only with all of its credit line: the admin requires it, this guards older rows.
  if (!m || typeof m !== 'object' || !m.url || !j.portraitCredit || !j.portraitLicence || !j.portraitSource) return null
  // Payload prefixes its own files with the server URL; keep only the path so the page
  // works on any host and next/image treats it as a local file.
  const own = m.url.match(/^https?:\/\/[^/]+(\/api\/media\/file\/.*)$/)
  return { url: own ? own[1] : m.url, alt: m.alt || `Portrait of ${j.name}`, credit: j.portraitCredit, licence: j.portraitLicence, source: j.portraitSource, width: m.width ?? null, height: m.height ?? null }
}

/** Judges sort by surname, as in a reporter's index: "K. Subba Rao" under R, "D.Y. Chandrachud" under C. */
function sortableName(name: string): string {
  const words = name.replace(/\b[A-Z]\.\s?/g, '').trim().split(/\s+/)
  return `${words.at(-1) ?? ''} ${name}`.toLowerCase()
}

// ---------- Cases ----------

export type CaseFilters = {
  q?: string
  court?: string
  judge?: string
  topic?: string
  statute?: string
  yearFrom?: number
  yearTo?: number
  verified?: boolean
  audio?: boolean
  sort?: CaseSort
  page?: number
}

export const PAGE_SIZE = 20

type RawParams = Record<string, string | string[] | undefined>

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const year = (v: string | undefined) => {
  const n = v ? Number(v) : NaN
  return Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : undefined
}
const slugParam = (v: string | undefined) => (v && /^[a-z0-9-]{1,120}$/.test(v) ? v : undefined)

/** Reads filters from a page's searchParams or an API request's query, ignoring anything malformed. */
export function parseCaseFilters(params: RawParams | URLSearchParams): CaseFilters {
  const get = (k: string) => (params instanceof URLSearchParams ? params.get(k) ?? undefined : one(params[k]))
  const sort = get('sort')
  const page = Number(get('page'))
  return {
    q: get('q')?.slice(0, 120),
    court: slugParam(get('court')),
    judge: slugParam(get('judge')),
    topic: slugParam(get('topic')),
    statute: slugParam(get('statute')),
    yearFrom: year(get('from')),
    yearTo: year(get('to')),
    verified: get('verified') === '1' || undefined,
    audio: get('audio') === '1' || undefined,
    sort: (SORTS as readonly string[]).includes(sort ?? '') ? (sort as CaseSort) : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  }
}

/** The query string for a set of filters, in the names parseCaseFilters reads. */
export function caseFiltersQuery(f: CaseFilters, overrides: Partial<CaseFilters> = {}): string {
  const all = { ...f, ...overrides }
  const qs = new URLSearchParams()
  if (all.q) qs.set('q', all.q)
  for (const k of ['court', 'judge', 'topic', 'statute'] as const) if (all[k]) qs.set(k, all[k]!)
  if (all.yearFrom) qs.set('from', String(all.yearFrom))
  if (all.yearTo) qs.set('to', String(all.yearTo))
  if (all.verified) qs.set('verified', '1')
  if (all.audio) qs.set('audio', '1')
  if (all.sort && all.sort !== 'newest') qs.set('sort', all.sort)
  if (all.page && all.page > 1) qs.set('page', String(all.page))
  const s = qs.toString()
  return s ? `?${s}` : ''
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()

export type CasePage = { cases: CaseCard[]; total: number; page: number; pages: number; filters: CaseFilters }

/** Published cases matching every filter given, a page at a time. Title, party and citation search only; /search covers full text. */
export async function findCases(filters: CaseFilters, pageSize = PAGE_SIZE): Promise<CasePage> {
  const { cases } = await getIndex()
  const q = filters.q ? norm(filters.q) : ''
  const has = (list: Ref[], slug?: string) => !slug || list.some((r) => r.slug === slug)
  const matches = cases.filter(
    (c) =>
      (!q || norm(`${c.title} ${c.citation ?? ''}`).includes(q)) &&
      (!filters.court || c.court?.slug === filters.court) &&
      has(c.bench, filters.judge) &&
      has(c.topics, filters.topic) &&
      has(c.statutes, filters.statute) &&
      (!filters.yearFrom || c.year >= filters.yearFrom) &&
      (!filters.yearTo || c.year <= filters.yearTo) &&
      (!filters.verified || c.status === 'verified') &&
      (!filters.audio || c.audio.length > 0),
  )
  const sort = filters.sort ?? 'newest'
  matches.sort((a, b) =>
    sort === 'title' ? a.title.localeCompare(b.title) : sort === 'oldest' ? a.decisionDate.localeCompare(b.decisionDate) : b.decisionDate.localeCompare(a.decisionDate),
  )
  const pages = Math.max(1, Math.ceil(matches.length / pageSize))
  const page = Math.min(filters.page ?? 1, pages)
  return { cases: matches.slice((page - 1) * pageSize, page * pageSize), total: matches.length, page, pages, filters }
}

export type FilterOptions = { courts: CourtSummary[]; judges: JudgeSummary[]; topics: TopicSummary[]; statutes: StatuteSummary[]; years: { from: number; to: number } | null }

/** Choices for the filter bar: only values that lead to at least one published case. */
export async function filterOptions(): Promise<FilterOptions> {
  const ix = await getIndex()
  const years = ix.cases.map((c) => c.year)
  return {
    courts: ix.courts,
    judges: ix.judges,
    topics: ix.topics.filter((t) => t.cases > 0),
    statutes: ix.statutes,
    years: years.length ? { from: Math.min(...years), to: Math.max(...years) } : null,
  }
}

// ---------- Courts, judges, topics, playlists ----------

export async function listCourts(): Promise<CourtSummary[]> {
  return (await getIndex()).courts
}

export async function getCourt(slug: string): Promise<CourtSummary | null> {
  return (await getIndex()).courts.find((c) => c.slug === slug) ?? null
}

export type JudgeQuery = { q?: string; court?: string; sort?: 'name' | 'cases' }

export async function listJudges(query: JudgeQuery = {}): Promise<JudgeSummary[]> {
  const q = query.q ? norm(query.q) : ''
  const list = (await getIndex()).judges.filter((j) => (!q || norm(j.name).includes(q)) && (!query.court || j.court?.slug === query.court))
  return query.sort === 'cases' ? [...list].sort((a, b) => b.cases - a.cases || a.name.localeCompare(b.name)) : list
}

export async function getJudge(slug: string): Promise<JudgeSummary | null> {
  return (await getIndex()).judges.find((j) => j.slug === slug) ?? null
}

/** Ids of published cases in which this judge wrote an opinion. */
export async function casesAuthoredBy(slug: string): Promise<Set<number>> {
  return (await getIndex()).authored.get(slug) ?? new Set()
}

export async function listTopics(): Promise<TopicSummary[]> {
  return (await getIndex()).topics
}

export async function getTopic(slug: string): Promise<TopicSummary | null> {
  return (await getIndex()).topics.find((t) => t.slug === slug) ?? null
}

export async function listPlaylists(query: { topic?: string; q?: string } = {}): Promise<PlaylistSummary[]> {
  const q = query.q ? norm(query.q) : ''
  return (await getIndex()).playlists
    .filter((p) => p.cases > 0 && (!query.topic || p.topic?.slug === query.topic) && (!q || norm(`${p.name} ${p.description ?? ''}`).includes(q)))
    .map(({ caseIds: _ids, ...rest }) => rest)
    .sort((a, b) => b.cases - a.cases || a.name.localeCompare(b.name))
}

/** Topics, courts, judges and playlists whose name matches, for "All" search results. */
export async function searchCatalogue(q: string, limit = 5) {
  const n = norm(q)
  if (!n) return { courts: [], judges: [], topics: [], playlists: [] }
  const ix = await getIndex()
  const hit = (name: string) => norm(name).includes(n)
  return {
    courts: ix.courts.filter((c) => hit(`${c.name} ${c.shortName}`)).slice(0, limit),
    judges: ix.judges.filter((j) => hit(j.name)).slice(0, limit),
    topics: ix.topics.filter((t) => hit(t.name)).slice(0, limit),
    playlists: (await listPlaylists({ q })).slice(0, limit),
  }
}
