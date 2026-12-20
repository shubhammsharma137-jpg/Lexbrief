/**
 * Cleans judge records imported before the Coram cleaner (OCR text in old reports):
 * splits joined names, drops case-title and page-header text, merges spellings of one
 * judge on a bench, then deletes judge records nothing uses. Last, links opinions that
 * have no author to the bench judge their author line names.
 *
 *   npm run tidy:judges -- dry-run   (show what would change)
 *   npm run tidy:judges
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { linkOpinionAuthors } from '../lib/import/authors'
import { tidyJudges } from '../lib/import/judges'

async function main() {
  const dryRun = process.argv.some((a) => a === '--dry-run' || a === 'dry-run')
  const payload = await getPayload({ config: await config })
  const report = await tidyJudges(payload, { dryRun })
  for (const b of report.benches) {
    console.log(`\n${b.title}: ${b.before.length} -> ${b.after.length} judges`)
    console.log(`  now: ${b.after.join('; ')}`)
  }
  console.log(`\n${dryRun ? 'Would remove' : 'Removed'} ${report.removed.length} judge records${report.removed.length ? ':' : '.'}`)
  for (const name of report.removed) console.log(`  - ${name}`)
  const authors = await linkOpinionAuthors(payload, { dryRun })
  console.log(`\n${dryRun ? 'Would link' : 'Linked'} ${authors.linked.length} opinion authors${authors.linked.length ? ':' : '.'}`)
  for (const a of authors.linked) console.log(`  ${a.judgment}: ${a.opinion} -> ${a.judge}`)
  if (authors.unmatched.length) console.log(`\nNot matched (set in the admin):`)
  for (const u of authors.unmatched) console.log(`  ${u.judgment}: ${u.opinion}`)
  if (dryRun) console.log('\nDry run: nothing was changed.')
  process.exit(0)
}

await main()
