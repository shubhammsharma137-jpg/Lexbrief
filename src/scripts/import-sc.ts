/**
 * Imports Supreme Court judgments from the AWS Open Data mirror (CC BY 4.0).
 *
 *   npm run import:sc -- 2017_10_569_999:k-s-puttaswamy-v-union-of-india-2017 [2018_...]
 *
 * Each judgment lands HIDDEN with an "Ingested" brief (R1/D3): a reviewer checks the
 * paragraphs, masking and brief in the admin before anyone publishes it.
 * Re-running is safe: the judgment is matched by its data path and its paragraphs replaced.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { extractText, getDocumentProxy } from 'unpdf'

import { parseMetadata } from '../lib/import/metadata'
import { cleanLines, parseJudgmentText, tidyOcr, type ParsedOpinion } from '../lib/import/scr'
import { sensitiveSignals } from '../lib/import/sensitive'

const BUCKET = 'https://indian-supreme-court-judgments.s3.amazonaws.com'
const CACHE = path.resolve('.cache/sc')
const sys = { overrideAccess: true } as const

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

async function cached(name: string, url: string): Promise<Buffer> {
  mkdirSync(CACHE, { recursive: true })
  const file = path.join(CACHE, name)
  if (existsSync(file)) return readFileSync(file)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  writeFileSync(file, buf)
  return buf
}

async function upsertBySlug<T extends 'courts' | 'judges'>(payload: Payload, collection: T, slug: string, data: Record<string, unknown>) {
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

export async function importJudgment(payload: Payload, dataPath: string, slugOverride?: string) {
  const year = dataPath.slice(0, 4)
  const meta = JSON.parse((await cached(`${dataPath}.json`, `${BUCKET}/metadata/json/year=${year}/${dataPath}.json`)).toString('utf8'))
  const pdf = await cached(`${dataPath}_EN.pdf`, `${BUCKET}/data/pdf/year=${year}/english/${dataPath}_EN.pdf`)

  const m = parseMetadata(meta.raw_html)
  if (!m.title || !m.decisionDate) throw new Error(`${dataPath}: could not read title or date from metadata`)

  const doc = await getDocumentProxy(new Uint8Array(pdf))
  const { text } = await extractText(doc, { mergePages: false })
  const raw = (text as string[]).map((t, i) => `<<<PAGE ${i + 1}>>>\n${t}`).join('\n')
  const { opinions, numberedBy } = parseJudgmentText(cleanLines(raw))
  if (opinions.length === 0) throw new Error(`${dataPath}: no paragraphs found (scanned without text? needs OCR)`)

  const court = await upsertBySlug(payload, 'courts', 'supreme-court-of-india', { name: 'Supreme Court of India', shortName: 'SC' })
  const bench: number[] = []
  for (const name of m.coram) bench.push(await upsertBySlug(payload, 'judges', slugify(name), { name, court }))

  const signals = sensitiveSignals(raw)
  const notes = [
    ...(numberedBy === 'lexbrief' ? ['The report has no paragraph numbers. LexBrief numbered the paragraphs from line breaks: check the breaks before publishing.'] : gapNotes(opinions)), ...(signals.length ? [`Sensitive-case signals: ${signals.join(', ')}. Check names are masked before publishing.`] : [])]
  const citations = [
    ...(m.scrCitation ? [{ text: m.scrCitation, reporter: 'SCR' as const }] : []),
    ...(m.neutralCitation ? [{ text: m.neutralCitation, reporter: 'neutral' as const }] : []),
  ]

  const existing = await payload.find({ collection: 'judgments', where: { 'source.dataPath': { equals: dataPath } }, limit: 1, depth: 0, ...sys })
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

  let count = 0
  for (const o of opinions) {
    await payload.create({ collection: 'opinions', data: { judgment: judgment.id, index: o.index, kind: o.author === 'Order of the Court' ? 'per_curiam' : o.index === 1 ? 'majority' : 'concurring', label: o.author }, ...sys })
    for (const p of o.paragraphs) {
      await payload.create({
        collection: 'paragraphs',
        data: { judgment: judgment.id, opinionIndex: o.index, number: p.number, anchor: `o${o.index}-p${p.number}`, text: tidyOcr(p.text) },
        ...sys,
      })
      count++
    }
  }

  const brief = await payload.find({ collection: 'briefs', where: byJudgment, limit: 1, depth: 0, ...sys })
  if (!brief.docs[0]) await payload.create({ collection: 'briefs', data: { judgment: judgment.id, status: 'ingested' }, ...sys })

  return { id: judgment.id, slug: judgment.slug, title: judgment.title, opinions: opinions.length, paragraphs: count, notes }
}

async function main() {
  // `payload run` passes positional arguments only, so a custom slug rides on the path: "<path>:<slug>".
  const args = process.argv.slice(2).filter((a) => /^\d{4}_/.test(a))
  if (args.length === 0) throw new Error('usage: npm run import:sc -- <data path>[:<slug>] ...')

  const payload = await getPayload({ config: await config })
  let failed = 0
  for (const arg of args) {
    const [p, slug] = arg.split(':')
    const r = await importJudgment(payload, p, slug).catch((e: Error) => {
      failed++
      console.error(`${p}: FAILED ${e.message}`)
      return null
    })
    if (!r) continue
    console.log(`${p}: ${r.title} -> /judgments/${r.slug} (hidden) · ${r.opinions} opinions · ${r.paragraphs} paragraphs`)
    for (const n of r.notes) console.log(`  note: ${n}`)
  }
  process.exit(failed ? 1 : 0)
}

await main()
