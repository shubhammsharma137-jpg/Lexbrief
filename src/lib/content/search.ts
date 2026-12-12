/**
 * Search over PUBLISHED judgments only (R1/D3). This is raw SQL, so Payload's access
 * rules do not apply here: every query below filters on visibility = 'published' itself,
 * and tests/int/search.int.spec.ts checks it.
 *
 * Ranking is Postgres full-text search for now. Embeddings and RRF fusion (eng review,
 * Section 1) slot in once the embedding model is chosen (T10).
 */
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

type Exec = { execute: (q: ReturnType<typeof sql>) => Promise<{ rows: Record<string, unknown>[] }> }

async function db(): Promise<Exec> {
  const payload = await getPayload({ config: await config })
  return (payload.db as unknown as { drizzle: Exec }).drizzle
}

/** "(2017) 10 SCC 1" and "2017 10 scc 1" both become "201710scc1". */
export function normaliseCitation(s: string): string {
  return s.toLowerCase().replace(/s\.\s*c\.\s*r\./g, 'scr').replace(/[^a-z0-9]/g, '')
}

/** Looks like a report or neutral citation: a year and a reporter abbreviation. */
export function looksLikeCitation(q: string): boolean {
  return /\b(1[89]|20)\d{2}\b/.test(q) && /\b(scc|air|scr|s\.\s*c\.\s*r\.|insc|sc)\b/i.test(q)
}

export type CitationHit = { slug: string; title: string; citation: string }

export async function lookupCitation(q: string): Promise<CitationHit | null> {
  const norm = normaliseCitation(q)
  if (norm.length < 6) return null
  const { rows } = await (await db()).execute(sql`
    SELECT j.slug, j.title, c.text AS citation
    FROM judgments_citations c
    JOIN judgments j ON j.id = c._parent_id
    WHERE j.visibility = 'published'
      AND regexp_replace(replace(lower(c.text), 's.c.r.', 'scr'), '[^a-z0-9]', '', 'g') = ${norm}
    LIMIT 1
  `)
  const r = rows[0]
  return r ? { slug: String(r.slug), title: String(r.title), citation: String(r.citation) } : null
}

export type SearchHit = {
  slug: string
  title: string
  decisionDate: string
  anchor: string | null
  snippet: string | null
  matches: number
}

const OPEN = '\u0001'
const CLOSE = '\u0002'

/** Snippets come back with \u0001…\u0002 around matched words; the page renders them as <mark>. */
export const SNIPPET_MARKS = { open: OPEN, close: CLOSE }

export async function searchPublished(q: string, limit = 20): Promise<SearchHit[]> {
  const text = q.trim().slice(0, 200)
  if (!text) return []
  const { rows } = await (await db()).execute(sql`
    WITH q AS (SELECT websearch_to_tsquery('english', ${text}) AS tsq),
    para AS (
      SELECT p.judgment_id, p.anchor, p.text, ts_rank_cd(p.search, q.tsq) AS rank
      FROM paragraphs p, q
      WHERE p.search @@ q.tsq
    ),
    best AS (
      SELECT DISTINCT ON (judgment_id) judgment_id, anchor, text, rank
      FROM para ORDER BY judgment_id, rank DESC
    ),
    counts AS (SELECT judgment_id, count(*) AS n, sum(rank) AS total FROM para GROUP BY judgment_id),
    titles AS (
      SELECT j.id AS judgment_id, ts_rank_cd(j.search, q.tsq) * 4 AS rank
      FROM judgments j, q WHERE j.search @@ q.tsq
    )
    SELECT j.slug, j.title, j.decision_date,
           b.anchor,
           CASE WHEN b.text IS NULL THEN NULL ELSE ts_headline('english', left(b.text, 20000), (SELECT tsq FROM q),
             ${`StartSel=${OPEN}, StopSel=${CLOSE}, MaxWords=40, MinWords=18, MaxFragments=1`}) END AS snippet,
           coalesce(c.n, 0) AS matches,
           coalesce(c.total, 0) + coalesce(t.rank, 0) AS score
    FROM judgments j
    LEFT JOIN best b ON b.judgment_id = j.id
    LEFT JOIN counts c ON c.judgment_id = j.id
    LEFT JOIN titles t ON t.judgment_id = j.id
    WHERE j.visibility = 'published' AND (b.judgment_id IS NOT NULL OR t.judgment_id IS NOT NULL)
    ORDER BY score DESC, j.decision_date DESC
    LIMIT ${limit}
  `)
  return rows.map((r) => ({
    slug: String(r.slug),
    title: String(r.title),
    decisionDate: String(r.decision_date),
    anchor: r.anchor ? String(r.anchor) : null,
    snippet: r.snippet ? String(r.snippet) : null,
    matches: Number(r.matches),
  }))
}
