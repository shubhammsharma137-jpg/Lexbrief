import { readFileSync } from 'node:fs'
import { getPayload } from 'payload'

import config from '../../src/payload.config.js'
import { cleanLines, splitOpinions, tidyOcr } from '../../src/lib/import/scr'

/** Published and hidden cases built from the real Puttaswamy OCR excerpt in tests/fixtures. */
export const e2eCase = { slug: 'e2e-puttaswamy-excerpt', hiddenSlug: 'e2e-hidden-case', title: 'K.S. Puttaswamy v. Union of India (excerpt)' }
const sys = { overrideAccess: true } as const

export async function seedCase() {
  const payload = await getPayload({ config })
  await cleanupCase()
  const court =
    (await payload.find({ collection: 'courts', where: { slug: { equals: 'supreme-court-of-india' } }, limit: 1, ...sys })).docs[0] ??
    (await payload.create({ collection: 'courts', data: { name: 'Supreme Court of India', shortName: 'SC', slug: 'supreme-court-of-india' }, ...sys }))

  const make = async (slug: string, title: string, visibility: 'hidden' | 'published') =>
    payload.create({
      collection: 'judgments',
      data: {
        title,
        slug,
        court: court.id,
        decisionDate: '2017-08-24',
        visibility,
        sourceUrl: 'https://indian-supreme-court-judgments.s3.amazonaws.com/data/pdf/year=2017/english/2017_10_569_999_EN.pdf',
        citations: [
          { text: '(2017) 10 SCC 1', reporter: 'SCC' },
          { text: '2017 INSC 801', reporter: 'neutral' },
        ],
      },
      ...sys,
    })

  const j = await make(e2eCase.slug, e2eCase.title, 'published')
  await make(e2eCase.hiddenSlug, 'Hidden case awaiting review', 'hidden')

  const opinions = splitOpinions(cleanLines(readFileSync('tests/fixtures/puttaswamy-scr-excerpt.txt', 'utf8')))
  for (const o of opinions) {
    await payload.create({ collection: 'opinions', data: { judgment: j.id, index: o.index, kind: 'concurring', label: o.author }, ...sys })
    for (const p of o.paragraphs)
      await payload.create({
        collection: 'paragraphs',
        data: { judgment: j.id, opinionIndex: o.index, number: p.number, anchor: 'x', text: tidyOcr(p.text), isKey: o.index === 3 && p.number === 2, page: o.index * 10 + p.number },
        ...sys,
      })
  }
  await payload.create({
    collection: 'briefs',
    data: {
      judgment: j.id,
      status: 'ai_draft',
      summary: 'A nine-judge bench unanimously held that privacy is a fundamental right.',
      holding: 'The right to privacy is protected as an intrinsic part of the right to life and personal liberty under Article 21.',
      ratio: [{ text: 'M.P. Sharma and Kharak Singh are overruled to that extent.', anchors: 'o3-p2' }],
    },
    ...sys,
  })
}

export async function cleanupCase() {
  const payload = await getPayload({ config })
  const js = await payload.find({ collection: 'judgments', where: { slug: { in: [e2eCase.slug, e2eCase.hiddenSlug] } }, depth: 0, ...sys })
  const ids = js.docs.map((d) => d.id)
  if (ids.length === 0) return
  for (const c of ['error-reports', 'briefs', 'paragraphs', 'opinions'] as const) await payload.delete({ collection: c, where: { judgment: { in: ids } }, ...sys })
  await payload.delete({ collection: 'judgments', where: { id: { in: ids } }, ...sys })
}
