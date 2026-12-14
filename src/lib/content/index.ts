/**
 * The only way reader pages, search, Ask and the sitemap read content (eng review, Section 1).
 * Every query runs with overrideAccess: false and no user, so Payload's published-only
 * access rules apply even if a caller forgets. Do not import getPayload in page components.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import type { AudioBrief, Brief, Judgment, Opinion, Paragraph, Track } from '@/payload-types'

const reader = { overrideAccess: false } as const

async function payload() {
  return getPayload({ config: await config })
}

export type OpinionOutline = { index: number; paragraphs: number; firstPage: number | null }

/**
 * The judgment page carries the brief, the key paragraphs and an outline of the
 * opinions, not the full text: readers open the court's PDF for that, and any
 * single paragraph loads on demand through getPublishedParagraph.
 */
export type JudgmentBundle = {
  judgment: Judgment
  opinions: Opinion[]
  outline: OpinionOutline[]
  keyParagraphs: Paragraph[]
  brief: Brief | null
  /** One per language, English first. */
  audio: AudioBrief[]
}

export async function getPublishedJudgment(slug: string): Promise<JudgmentBundle | null> {
  const p = await payload()
  const found = await p.find({ collection: 'judgments', where: { slug: { equals: slug } }, depth: 1, limit: 1, ...reader })
  const judgment = found.docs[0]
  if (!judgment) return null

  const byJudgment = { judgment: { equals: judgment.id } }
  const [opinions, keyParagraphs, outlineRows, briefs, audio] = await Promise.all([
    p.find({ collection: 'opinions', where: byJudgment, sort: 'index', depth: 1, limit: 50, ...reader }),
    p.find({ collection: 'paragraphs', where: { ...byJudgment, isKey: { equals: true } }, sort: ['opinionIndex', 'number'], depth: 0, pagination: false, ...reader }),
    p.find({
      collection: 'paragraphs',
      where: byJudgment,
      sort: ['opinionIndex', 'number'],
      select: { opinionIndex: true, page: true },
      depth: 0,
      pagination: false,
      ...reader,
    }),
    p.find({ collection: 'briefs', where: byJudgment, depth: 0, limit: 1, ...reader }),
    p.find({ collection: 'audio-briefs', where: byJudgment, depth: 0, limit: 10, ...reader }),
  ])

  const outline = new Map<number, OpinionOutline>()
  for (const row of outlineRows.docs) {
    const o = outline.get(row.opinionIndex) ?? { index: row.opinionIndex, paragraphs: 0, firstPage: row.page ?? null }
    o.paragraphs++
    outline.set(row.opinionIndex, o)
  }

  return {
    judgment,
    opinions: opinions.docs,
    outline: [...outline.values()],
    keyParagraphs: keyParagraphs.docs,
    brief: briefs.docs[0] ?? null,
    audio: [...audio.docs].sort((a, b) => ['en', 'hi', 'ta'].indexOf(a.language) - ['en', 'hi', 'ta'].indexOf(b.language)),
  }
}

export type TrackItem = { judgment: Judgment; note?: string | null; position: number }

/** A track with only the published cases, in study order. */
export async function getTrack(slug: string): Promise<{ track: Track; items: TrackItem[] } | null> {
  const p = await payload()
  const found = await p.find({ collection: 'tracks', where: { slug: { equals: slug } }, depth: 0, limit: 1, ...reader })
  const track = found.docs[0]
  if (!track) return null

  const ids = (track.items ?? []).map((i) => (typeof i.judgment === 'object' ? i.judgment.id : i.judgment))
  if (ids.length === 0) return { track, items: [] }

  const published = await p.find({ collection: 'judgments', where: { id: { in: ids } }, depth: 1, pagination: false, ...reader })
  const byId = new Map(published.docs.map((j) => [j.id, j]))

  const items: TrackItem[] = []
  ;(track.items ?? []).forEach((item, i) => {
    const id = typeof item.judgment === 'object' ? item.judgment.id : item.judgment
    const judgment = byId.get(id)
    if (judgment) items.push({ judgment, note: item.note, position: i + 1 })
  })
  return { track, items }
}

export async function listTracks(): Promise<Track[]> {
  const p = await payload()
  const res = await p.find({ collection: 'tracks', depth: 0, limit: 20, sort: 'title', ...reader })
  return res.docs
}

/** Brief statuses for a set of judgments, for "Verified"/"AI draft" labels on lists. */
export async function briefStatuses(judgmentIds: number[]): Promise<Map<number, Brief['status']>> {
  if (judgmentIds.length === 0) return new Map()
  const p = await payload()
  const res = await p.find({
    collection: 'briefs',
    where: { judgment: { in: judgmentIds } },
    depth: 0,
    pagination: false,
    select: { judgment: true, status: true },
    ...reader,
  })
  return new Map(res.docs.map((b) => [typeof b.judgment === 'object' ? b.judgment.id : b.judgment, b.status]))
}

/** Every published judgment slug, for the sitemap. */
export async function publishedSlugs(): Promise<{ slug: string; updatedAt: string }[]> {
  const p = await payload()
  const res = await p.find({ collection: 'judgments', depth: 0, pagination: false, select: { slug: true, updatedAt: true }, ...reader })
  return res.docs.map((d) => ({ slug: d.slug, updatedAt: d.updatedAt }))
}

export type ParagraphView = { anchor: string; opinionIndex: number; number: number; text: string; page: number | null; pdfUrl: string | null }

/** One paragraph of a published judgment, for the paragraph sheet. */
export async function getPublishedParagraph(slug: string, anchor: string): Promise<ParagraphView | null> {
  const p = await payload()
  const found = await p.find({ collection: 'judgments', where: { slug: { equals: slug } }, depth: 0, limit: 1, select: { sourceUrl: true }, ...reader })
  const judgment = found.docs[0]
  if (!judgment) return null
  const res = await p.find({ collection: 'paragraphs', where: { judgment: { equals: judgment.id }, anchor: { equals: anchor } }, depth: 0, limit: 1, ...reader })
  const para = res.docs[0]
  if (!para) return null
  return {
    anchor: para.anchor,
    opinionIndex: para.opinionIndex,
    number: para.number,
    text: para.text,
    page: para.page ?? null,
    pdfUrl: judgment.sourceUrl ?? null,
  }
}
