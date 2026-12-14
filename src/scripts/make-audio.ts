/**
 * Makes the audio brief for verified briefs now, without waiting for the job queue.
 * Uses the services chosen in Settings → AI services.
 *
 *   npm run audio:make -- k-s-puttaswamy-v-union-of-india-2017
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { generateAudio } from '../lib/ai/audio'

async function main() {
  const slugs = process.argv.slice(2).filter((a) => /^[a-z0-9-]+$/.test(a))
  if (slugs.length === 0) throw new Error('usage: npm run audio:make -- <judgment slug> ...')
  const payload = await getPayload({ config: await config })
  let failed = 0
  for (const slug of slugs) {
    const j = await payload.find({ collection: 'judgments', where: { slug: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true })
    const brief = j.docs[0] && (await payload.find({ collection: 'briefs', where: { judgment: { equals: j.docs[0].id } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
    if (!brief) {
      failed++
      console.error(`${slug}: no such judgment or brief`)
      continue
    }
    try {
      const results = await generateAudio(payload, brief.id)
      if (results.length === 0) console.log(`${slug}: speech is off in Settings → AI services`)
      for (const r of results) {
        if (r.status === 'failed') failed++
        console.log(`${slug} [${r.language}]: ${r.status}${r.duration ? ` · ${r.duration}s` : ''}${r.error ? ` · ${r.error}` : ''}`)
      }
    } catch (e) {
      failed++
      console.error(`${slug}: ${(e as Error).message}`)
    }
  }
  process.exit(failed ? 1 : 0)
}

await main()
