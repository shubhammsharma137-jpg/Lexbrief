import type { Payload } from 'payload'

import { cleanCoram } from './metadata'
import { slugify, upsertBySlug } from './run'

const sys = { overrideAccess: true } as const
const idOf = (v: number | { id: number }) => (typeof v === 'object' ? v.id : v)

export type TidyReport = {
  /** Judgments whose bench changed: title, then the bench before and after. */
  benches: { title: string; before: string[]; after: string[] }[]
  /** Judge records removed because nothing refers to them any more. */
  removed: string[]
}

/**
 * Re-reads every bench through cleanCoram, so judges imported before the cleaner
 * existed are split, trimmed and de-duplicated, then removes judge records that no
 * bench or opinion refers to. Only bench links change; judgment text is not touched.
 * With dryRun, reports what it would do and writes nothing.
 */
export async function tidyJudges(payload: Payload, { dryRun = false } = {}): Promise<TidyReport> {
  const report: TidyReport = { benches: [], removed: [] }
  const judgments = await payload.find({ collection: 'judgments', depth: 1, pagination: false, select: { title: true, bench: true, court: true }, ...sys })

  for (const j of judgments.docs) {
    const before = (j.bench ?? []).map((b) => (typeof b === 'object' ? b.name : String(b)))
    const after = cleanCoram(before, j.title)
    if (before.join('|') === after.join('|')) continue
    report.benches.push({ title: j.title, before, after })
    if (dryRun) continue
    const court = j.court ? idOf(j.court as number | { id: number }) : undefined
    const bench: number[] = []
    for (const name of after) bench.push(await upsertBySlug(payload, 'judges', slugify(name), { name, court }))
    await payload.update({ collection: 'judgments', id: j.id, data: { bench }, ...sys })
  }

  const [judges, used, authors] = await Promise.all([
    payload.find({ collection: 'judges', depth: 0, pagination: false, select: { name: true }, ...sys }),
    payload.find({ collection: 'judgments', depth: 0, pagination: false, select: { bench: true }, ...sys }),
    payload.find({ collection: 'opinions', depth: 0, pagination: false, select: { authors: true }, ...sys }),
  ])
  const refs = new Set<number>()
  for (const j of used.docs) for (const b of j.bench ?? []) refs.add(idOf(b as number | { id: number }))
  for (const o of authors.docs) for (const a of o.authors ?? []) refs.add(idOf(a as number | { id: number }))
  for (const judge of judges.docs) {
    if (refs.has(judge.id)) continue
    // In a dry run the benches were not rewritten, so only report names the cleaner rejects.
    if (dryRun && cleanCoram([judge.name]).join() === judge.name) continue
    report.removed.push(judge.name)
    if (!dryRun) await payload.delete({ collection: 'judges', id: judge.id, ...sys })
  }
  return report
}
