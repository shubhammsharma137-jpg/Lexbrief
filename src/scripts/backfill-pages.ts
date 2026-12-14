/**
 * Records the PDF page of every paragraph for judgments imported before pages
 * were tracked. Text is not touched, so published judgments are safe.
 *
 *   npm run backfill:pages            (every imported judgment)
 *   npm run backfill:pages -- 2017_10_569_999
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { backfillPages } from '../lib/import/run'

async function main() {
  const payload = await getPayload({ config: await config })
  let paths = process.argv.slice(2).filter((a) => /^\d{4}_/.test(a))
  if (paths.length === 0) {
    const all = await payload.find({ collection: 'judgments', depth: 0, pagination: false, overrideAccess: true })
    paths = all.docs.map((j) => j.source?.dataPath).filter((p): p is string => Boolean(p))
  }
  let failed = 0
  for (const p of paths) {
    try {
      const r = await backfillPages(payload, p, { cache: true })
      console.log(`${p}: ${r.slug} · ${r.paragraphs} paragraphs over ${r.pages} pages`)
    } catch (e) {
      failed++
      console.error(`${p}: FAILED ${(e as Error).message}`)
    }
  }
  process.exit(failed ? 1 : 0)
}

await main()
