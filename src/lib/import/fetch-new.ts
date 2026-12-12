/**
 * The daily Supreme Court fetch (eng review D1, D4, D10). Lists the AWS Open Data mirror
 * for judgments added recently, imports the ones LexBrief does not have yet, and logs
 * the run. Every import lands HIDDEN with an "Ingested" brief: nothing is published and
 * nothing is AI-drafted here. Drafting happens only when a reviewer asks (D10).
 */
import type { Payload } from 'payload'

import { BUCKET, importJudgment } from './run'

export type MirrorObject = { dataPath: string; lastModified: Date }
export type Lister = (year: number) => Promise<MirrorObject[]>
export type Importer = (payload: Payload, dataPath: string) => Promise<{ title: string; slug?: string | null }>

const sys = { overrideAccess: true } as const
const DATA_PATH = /^metadata\/json\/year=\d{4}\/(\d{4}_[\w-]+)\.json$/

/** Parses one page of an S3 ListObjectsV2 response. */
export function parseListing(xml: string): { objects: MirrorObject[]; next: string | null } {
  const objects: MirrorObject[] = []
  for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const key = /<Key>([^<]+)<\/Key>/.exec(m[1])?.[1]
    const modified = /<LastModified>([^<]+)<\/LastModified>/.exec(m[1])?.[1]
    const path = key ? DATA_PATH.exec(key)?.[1] : null
    if (path && modified) objects.push({ dataPath: path, lastModified: new Date(modified) })
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml)
  const next = truncated ? (/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(xml)?.[1] ?? null) : null
  return { objects, next }
}

export const listMirrorYear: Lister = async (year) => {
  const out: MirrorObject[] = []
  let token: string | null = null
  for (let page = 0; page < 50; page++) {
    const url = new URL(BUCKET)
    url.searchParams.set('list-type', '2')
    url.searchParams.set('prefix', `metadata/json/year=${year}/`)
    if (token) url.searchParams.set('continuation-token', token)
    const res = await fetch(url)
    if (!res.ok) throw new Error(`listing ${year}: HTTP ${res.status}`)
    const { objects, next } = parseListing(await res.text())
    out.push(...objects)
    if (!next) break
    token = next
  }
  return out
}

export type FetchOptions = {
  now?: Date
  /** Only judgments the mirror added or changed in this many days. Stops a first run backfilling years. */
  lookbackDays?: number
  /** At most this many imports per run; the rest wait for the next day. */
  limit?: number
  list?: Lister
  importOne?: Importer
}

export type FetchResult = { found: number; imported: string[]; failed: string[]; deferred: number; runId: number }

export async function fetchNewJudgments(payload: Payload, opts: FetchOptions = {}): Promise<FetchResult> {
  const now = opts.now ?? new Date()
  const lookbackDays = opts.lookbackDays ?? 14
  const limit = opts.limit ?? 20
  const list = opts.list ?? listMirrorYear
  const importOne = opts.importOne ?? ((p: Payload, path: string) => importJudgment(p, path, { cache: false }))
  const since = new Date(now.getTime() - lookbackDays * 86_400_000)

  const years = [...new Set([since.getUTCFullYear(), now.getUTCFullYear()])]
  const recent = (await Promise.all(years.map(list))).flat().filter((o) => o.lastModified >= since)

  const paths = [...new Set(recent.map((o) => o.dataPath))]
  const known = paths.length
    ? await payload.find({ collection: 'judgments', where: { 'source.dataPath': { in: paths } }, limit: paths.length, depth: 0, select: { source: true }, ...sys })
    : { docs: [] }
  const have = new Set(known.docs.map((d) => d.source?.dataPath))
  const fresh = recent
    .filter((o) => !have.has(o.dataPath))
    .sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime() || a.dataPath.localeCompare(b.dataPath))
  const unique = [...new Map(fresh.map((o) => [o.dataPath, o])).values()]
  const batch = unique.slice(0, limit)

  const log: string[] = []
  const imported: string[] = []
  const failed: string[] = []
  for (const o of batch) {
    try {
      const r = await importOne(payload, o.dataPath)
      imported.push(o.dataPath)
      log.push(`${o.dataPath}: imported "${r.title}" (hidden)`)
    } catch (e) {
      failed.push(o.dataPath)
      log.push(`${o.dataPath}: FAILED ${(e as Error).message}`)
    }
  }
  const deferred = unique.length - batch.length
  if (deferred > 0) log.push(`${deferred} more left for the next run (limit ${limit}).`)

  const summary = unique.length === 0 ? 'Nothing new on the mirror' : `${imported.length} imported, ${failed.length} failed${deferred ? `, ${deferred} deferred` : ''}`
  const run = await payload.create({
    collection: 'fetch-runs',
    data: { summary, startedAt: now.toISOString(), finishedAt: new Date().toISOString(), found: unique.length, imported: imported.length, failed: failed.length, deferred, log: log.join('\n') || null },
    ...sys,
  })
  return { found: unique.length, imported, failed, deferred, runId: run.id }
}
