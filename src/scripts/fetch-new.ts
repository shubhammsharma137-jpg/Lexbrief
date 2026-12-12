/**
 * Runs the daily fetch once, by hand:  npm run fetch:new
 * In production the Payload job queue runs it every morning (see payload.config.ts).
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { fetchNewJudgments } from '../lib/import/fetch-new'

const payload = await getPayload({ config: await config })
const r = await fetchNewJudgments(payload)
console.log(`found ${r.found} · imported ${r.imported.length} · failed ${r.failed.length} · deferred ${r.deferred} (fetch run ${r.runId})`)
for (const p of r.failed) console.error(`  failed: ${p}`)
process.exit(r.failed.length ? 1 : 0)
