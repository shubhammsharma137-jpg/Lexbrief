/**
 * Imports Supreme Court judgments from the AWS Open Data mirror (CC BY 4.0).
 *
 *   npm run import:sc -- 2017_10_569_999:k-s-puttaswamy-v-union-of-india-2017 [2018_...]
 *
 * Each judgment lands HIDDEN with an "Ingested" brief (R1/D3): a reviewer checks the
 * paragraphs, masking and brief in the admin before anyone publishes it.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { importJudgment } from '../lib/import/run'

async function main() {
  // `payload run` passes positional arguments only, so a custom slug rides on the path: "<path>:<slug>".
  const args = process.argv.slice(2).filter((a) => /^\d{4}_/.test(a))
  if (args.length === 0) throw new Error('usage: npm run import:sc -- <data path>[:<slug>] ...')

  const payload = await getPayload({ config: await config })
  let failed = 0
  for (const arg of args) {
    const [p, slug] = arg.split(':')
    const r = await importJudgment(payload, p, { slug, cache: true }).catch((e: Error) => {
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
