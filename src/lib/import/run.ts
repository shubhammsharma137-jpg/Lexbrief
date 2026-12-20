/**
 * One judgment from the AWS Open Data mirror (CC BY 4.0) into Payload, HIDDEN with an
 * "Ingested" brief (R1/D3). Used by the import:sc command and the daily fetch job.
 *
 * Re-importing an unpublished judgment replaces its opinions and paragraphs. A
 * published one is refused: paragraph text is frozen once readers can cite it (OV-10).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import type { Payload } from 'payload'
import { extractText, getDocumentProxy } from 'unpdf'

import { matchAuthor, type BenchJudge } from './authors'
import { parseMetadata } from './metadata'
import { cleanLines, paragraphPages, parseJudgmentText, tidyOcr, type ParsedOpinion } from './scr'
import { sensitiveSignals } from './sensitive'

export const BUCKET = 'https://indian-supreme-court-judgments.s3.amazonaws.com'
const CACHE = path.resolve('.cache/sc')
const sys = { overrideAccess: true } as const

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export type ImportOptions = { slug?: string; cache?: boolean }

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

/** The CLI keeps downloads in .cache/sc so re-runs are quick; the daily job does not. */
async function cached(name: string, url: string, useCache = true): Promise<Buffer> {
  if (!useCache) return download(url)
  mkdirSync(CACHE, { recursive: true })
  const file = path.join(CACHE, name)
  if (existsSync(file)) return readFileSync(file)
  const buf = await download(url)
  writeFileSync(file, buf)
  return buf
}

export async function upsertBySlug<T extends 'courts' | 'judges'>(payload: Payload, collection: T, slug: string, data: Record<string, unknown>) {
  const found = await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1, depth: 0, ...sys })
  if (found.docs[0]) return found.docs[0].id as number
  const created = await payload.create({ collection, data: { ...data, slug } as never, ...sys })
  return created.id as number
}

function gapNotes(opinions: ParsedOpinion[]): string[] {
  const notes: string[] = []
  for (const o of opinions) {
    const nums = o.paragraphs.map((p) => p.number)
    const missing: number[] = []
    nums.forEach((n, i) => {
      if (i > 0) for (let k = nums[i - 1] + 1; k < n; k++) missing.push(k)
    })
    if (missing.length) notes.push(`Opinion ${o.index} (${o.author}): paragraph starts not found for ${missing.join(', ')}; their text is inside the paragraph before.`)
  }
  return notes
}

export async function importJudgment(payload: Payload, dataPath: string, opts: ImportOptions = {}) {
  const slugOverride = opts.slug
  const year = dataPath.slice(0, 4)
  const existing = await payload.find({ collection: 'judgments', where: { 'source.dataPath': { equals: dataPath } }, limit: 1, depth: 0, ...sys })
  if (existing.docs[0]?.visibility === 'published') throw new Error(`${dataPath}: already published; its paragraphs are frozen (hide it first to re-import)`)
  const meta = JSON.parse((await cached(`${dataPath}.json`, `${BUCKET}/metadata/json/year=${year}/${dataPath}.json`, opts.cache)).toString('utf8'))
  const pdf = await cached(`${dataPath}_EN.pdf`, `${BUCKET}/data/pdf/year=${year}/english/${dataPath}_EN.pdf`, opts.cache)

  const m = parseMetadata(meta.raw_html)
  if (!m.title || !m.decisionDate) throw new Error(`${dataPath}: could not read title or date from metadata`)

  const doc = await getDocumentProxy(new Uint8Array(pdf))
  const { text } = await extractText(doc, { mergePages: false })
  const raw = (text as string[]).map((t, i) => `<<<PAGE ${i + 1}>>>\n${t}`).join('\n')
  const { opinions, numberedBy } = parseJudgmentText(cleanLines(raw))
  if (opinions.length === 0) throw new Error(`${dataPath}: no paragraphs found (scanned without text? needs OCR)`)

  const court = await upsertBySlug(payload, 'courts', 'supreme-court-of-india', { name: 'Supreme Court of India', shortName: 'SC' })
  const bench: number[] = []
  const benchJudges: BenchJudge[] = []
  for (const name of m.coram) {
    const id = await upsertBySlug(payload, 'judges', slugify(name), { name, court })
    bench.push(id)
    benchJudges.push({ id, name })
  }

  const signals = sensitiveSignals(raw)
  const authorOf = new Map(opinions.map((o) => [o.index, matchAuthor(o.author, benchJudges)]))
  const unmatched = opinions.filter((o) => o.author !== 'Order of the Court' && authorOf.get(o.index) === null)
  const notes = [
    ...(numberedBy === 'lexbrief' ? ['The report has no paragraph numbers. LexBrief numbered the paragraphs from line breaks: check the breaks before publishing.'] : gapNotes(opinions)), ...(signals.length ? [`Sensitive-case signals: ${signals.join(', ')}. Check names are masked before publishing.`] : []),
    ...unmatched.map((o) => `Opinion ${o.index}: author "${o.author}" not matched to a bench judge; set the author in the admin.`),
  ]
  const citations = [
    ...(m.scrCitation ? [{ text: m.scrCitation, reporter: 'SCR' as const }] : []),
    ...(m.neutralCitation ? [{ text: m.neutralCitation, reporter: 'neutral' as const }] : []),
  ]

  const data = {
    title: m.title,
    caseNumber: m.caseNumber,
    court,
    decisionDate: m.decisionDate,
    bench,
    citations,
    sensitive: signals.length > 0,
    sourceUrl: `${BUCKET}/data/pdf/year=${year}/english/${dataPath}_EN.pdf`,
    source: { dataPath, headnote: tidyOcr(m.headnote), importNotes: notes.join('\n') || null, importedAt: new Date().toISOString() },
  }
  const judgment = existing.docs[0]
    ? await payload.update({ collection: 'judgments', id: existing.docs[0].id, data: slugOverride ? { ...data, slug: slugOverride } : data, ...sys })
    : await payload.create({ collection: 'judgments', data: { ...data, slug: slugOverride ?? `${slugify(m.title)}-${year}`, visibility: 'hidden' }, ...sys })

  const byJudgment = { judgment: { equals: judgment.id } }
  await payload.delete({ collection: 'paragraphs', where: byJudgment, ...sys })
  await payload.delete({ collection: 'opinions', where: byJudgment, ...sys })

  const pages = paragraphPages(
    text as string[],
    opinions.flatMap((o) => o.paragraphs.map((p) => ({ anchor: `o${o.index}-p${p.number}`, text: tidyOcr(p.text) }))),
  )
  let count = 0
  for (const o of opinions) {
    const author = authorOf.get(o.index) ?? null
    await payload.create({
      collection: 'opinions',
      data: { judgment: judgment.id, index: o.index, kind: o.author === 'Order of the Court' ? 'per_curiam' : o.index === 1 ? 'majority' : 'concurring', label: o.author, authors: author ? [author] : [] },
      ...sys,
    })
    for (const p of o.paragraphs) {
      await payload.create({
        collection: 'paragraphs',
        data: { judgment: judgment.id, opinionIndex: o.index, number: p.number, anchor: `o${o.index}-p${p.number}`, text: tidyOcr(p.text), page: pages.get(`o${o.index}-p${p.number}`) },
        ...sys,
      })
      count++
    }
  }

  const brief = await payload.find({ collection: 'briefs', where: byJudgment, limit: 1, depth: 0, ...sys })
  if (!brief.docs[0]) await payload.create({ collection: 'briefs', data: { judgment: judgment.id, status: 'ingested' }, ...sys })

  return { id: judgment.id, slug: judgment.slug, title: judgment.title, opinions: opinions.length, paragraphs: count, notes }
}


/**
 * Sets the PDF page of every paragraph of an already imported judgment without
 * touching its text, so it also works on published (frozen) judgments.
 */
export async function backfillPages(payload: Payload, dataPath: string, opts: ImportOptions = {}) {
  const found = await payload.find({ collection: 'judgments', where: { 'source.dataPath': { equals: dataPath } }, limit: 1, depth: 0, ...sys })
  const judgment = found.docs[0]
  if (!judgment) throw new Error(`${dataPath}: not imported`)
  const year = dataPath.slice(0, 4)
  const pdf = await cached(`${dataPath}_EN.pdf`, `${BUCKET}/data/pdf/year=${year}/english/${dataPath}_EN.pdf`, opts.cache)
  const { text } = await extractText(await getDocumentProxy(new Uint8Array(pdf)), { mergePages: false })
  const paras = await payload.find({ collection: 'paragraphs', where: { judgment: { equals: judgment.id } }, sort: ['opinionIndex', 'number'], depth: 0, pagination: false, ...sys })
  const pages = paragraphPages(text as string[], paras.docs.map((p) => ({ anchor: p.anchor, text: p.text })))
  for (const p of paras.docs) {
    const page = pages.get(p.anchor)
    if (page && page !== p.page) await payload.update({ collection: 'paragraphs', id: p.id, data: { page }, ...sys })
  }
  return { slug: judgment.slug, paragraphs: paras.docs.length, pages: (text as string[]).length }
}
