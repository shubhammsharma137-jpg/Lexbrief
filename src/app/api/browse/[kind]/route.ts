import { NextResponse } from 'next/server'

import {
  filterOptions,
  findCases,
  getCourt,
  getJudge,
  getTopic,
  listCourts,
  listJudges,
  listPlaylists,
  listTopics,
  parseCaseFilters,
  PAGE_SIZE,
} from '@/lib/content/browse'

/**
 * Public, read-only browse API. Published cases only; same data as the reader tabs.
 *
 *   GET /api/browse/cases?q=&court=&judge=&topic=&statute=&from=&to=&verified=1&audio=1&sort=newest|oldest|title&page=&limit=
 *   GET /api/browse/courts[?slug=]
 *   GET /api/browse/judges[?slug=|?q=&court=&sort=name|cases]
 *   GET /api/browse/topics[?slug=]
 *   GET /api/browse/playlists[?topic=&q=]
 *   GET /api/browse/filters
 */
export const dynamic = 'force-dynamic'

const headers = { 'Cache-Control': 'public, max-age=60' }
const ok = (body: unknown) => NextResponse.json(body, { headers })
const notFound = (what: string) => NextResponse.json({ error: `No ${what} with that slug.` }, { status: 404 })

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  const url = new URL(req.url)
  const slug = url.searchParams.get('slug')

  switch (kind) {
    case 'cases': {
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || PAGE_SIZE, 1), 100)
      const result = await findCases(parseCaseFilters(url.searchParams), limit)
      // Database ids stay internal: readers link by slug.
      return ok({ ...result, cases: result.cases.map(({ id: _id, ...c }) => c) })
    }
    case 'courts':
      if (slug) return (await getCourt(slug).then((c) => (c ? ok(c) : null))) ?? notFound('court')
      return ok({ courts: await listCourts() })
    case 'judges': {
      if (slug) return (await getJudge(slug).then((j) => (j ? ok(j) : null))) ?? notFound('judge')
      const sort = url.searchParams.get('sort') === 'cases' ? 'cases' : 'name'
      return ok({
        judges: await listJudges({ q: url.searchParams.get('q') ?? undefined, court: url.searchParams.get('court') ?? undefined, sort }),
      })
    }
    case 'topics':
      if (slug) return (await getTopic(slug).then((t) => (t ? ok(t) : null))) ?? notFound('topic')
      return ok({ topics: await listTopics() })
    case 'playlists':
      return ok({ playlists: await listPlaylists({ topic: url.searchParams.get('topic') ?? undefined, q: url.searchParams.get('q') ?? undefined }) })
    case 'filters':
      return ok(await filterOptions())
    default:
      return NextResponse.json({ error: 'Unknown list. Use cases, courts, judges, topics, playlists or filters.' }, { status: 404 })
  }
}
