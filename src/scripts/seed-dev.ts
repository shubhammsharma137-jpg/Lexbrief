/**
 * Local development seed. Run after importing the six track cases with import:sc.
 *
 *   npm run seed:dev
 *
 * Refuses to run in production. It does the editorial steps a reviewer would do in the
 * admin, so the reader pages have something to show locally: short titles, report
 * citations, the presiding Chief Justice, the Constitutional Law track, and an
 * "AI draft" brief for Puttaswamy. Nothing here is marked Verified, because no legal
 * reviewer has checked it.
 */
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

const sys = { overrideAccess: true } as const

type Case = {
  slug: string
  title: string
  citations: { text: string; reporter: 'SCC' | 'AIR' | 'SCR' | 'neutral' | 'other' }[]
  presiding?: RegExp
  note: string
  publish: boolean
}

// Report citations are the standard ones; SCR and neutral citations come from the import.
const CASES: Case[] = [
  {
    slug: 'a-k-gopalan-v-state-of-madras-1950',
    title: 'A.K. Gopalan v. State of Madras',
    citations: [{ text: 'AIR 1950 SC 27', reporter: 'AIR' }],
    presiding: /kania/i,
    note: 'Read Articles 19, 21 and 22 as separate codes; the view later rejected in Cooper and Maneka Gandhi.',
    publish: true,
  },
  {
    slug: 'i-c-golak-nath-v-state-of-punjab-1967',
    title: 'I.C. Golak Nath v. State of Punjab',
    citations: [{ text: 'AIR 1967 SC 1643', reporter: 'AIR' }],
    presiding: /subba rao/i,
    note: 'Held that Parliament could not amend fundamental rights; answered by the 24th Amendment and Kesavananda.',
    // Imported as one part: a reviewer has to split the opinions before it is published.
    publish: false,
  },
  {
    slug: 'maneka-gandhi-v-union-of-india-1978',
    title: 'Maneka Gandhi v. Union of India',
    citations: [{ text: '(1978) 1 SCC 248', reporter: 'SCC' }],
    presiding: /beg/i,
    note: '"Procedure established by law" must be fair, just and reasonable; Articles 14, 19 and 21 read together.',
    publish: true,
  },
  {
    slug: 'minerva-mills-v-union-of-india-1980',
    title: 'Minerva Mills Ltd. v. Union of India',
    citations: [{ text: '(1980) 3 SCC 625', reporter: 'SCC' }],
    presiding: /chandrachud/i,
    note: 'Limited amending power is part of the basic structure; clauses (4) and (5) of Article 368 struck down.',
    publish: true,
  },
  {
    slug: 's-r-bommai-v-union-of-india-1994',
    title: 'S.R. Bommai v. Union of India',
    citations: [{ text: '(1994) 3 SCC 1', reporter: 'SCC' }],
    note: 'President’s Rule under Article 356 is open to judicial review; secularism is part of the basic structure.',
    publish: true,
  },
  {
    slug: 'k-s-puttaswamy-v-union-of-india-2017',
    title: 'K.S. Puttaswamy v. Union of India',
    citations: [{ text: '(2017) 10 SCC 1', reporter: 'SCC' }],
    presiding: /khehar/i,
    note: 'Privacy is a fundamental right, protected by Article 21 and the freedoms in Part III.',
    publish: true,
  },
]

const PUTTASWAMY_KEY = ['o1-p119', 'o1-p169', 'o1-p183', 'o1-p185', 'o2-p81', 'o6-p69', 'o7-p2']

const PUTTASWAMY_BRIEF = {
  status: 'ai_draft' as const,
  summary:
    'A nine-judge bench unanimously held that privacy is a fundamental right, protected as an intrinsic part of the right to life and personal liberty under Article 21 and as part of the freedoms in Part III. It overruled M.P. Sharma (1954) and, to the extent it held otherwise, Kharak Singh (1962).',
  facts:
    'Petitions challenging the Aadhaar scheme argued that collecting biometric and demographic data violated the right to privacy. The Union of India, through the Attorney General, objected that the Constitution recognises no fundamental right to privacy, relying on M.P. Sharma v. Satish Chandra (eight judges) and Kharak Singh v. State of U.P. (six judges).\n\nBecause those benches were larger than the later benches that had recognised privacy, a three-judge bench referred the question in August 2015, and a five-judge bench placed it before nine judges in July 2017. The nine judges answered only the reference; the validity of Aadhaar went back to the regular bench.',
  issues: [
    { text: 'Is the right to privacy a fundamental right under the Constitution of India?' },
    { text: 'Were M.P. Sharma and Kharak Singh correctly decided in so far as they held that it is not?' },
  ],
  holding:
    'The right to privacy is protected as an intrinsic part of the right to life and personal liberty under Article 21 and as a part of the freedoms guaranteed by Part III. M.P. Sharma is overruled, and Kharak Singh is overruled to the extent that it holds privacy is not protected by the Constitution (Order of the Court).',
  ratio: [
    {
      text: 'Privacy is an element of human dignity and of liberty. It is not lost or surrendered merely because a person is in a public place.',
      anchors: 'o1-p169, o1-p185',
    },
    {
      text: 'Privacy protects bodily integrity, personal autonomy, informational self-determination and the choices a person makes about intimate matters such as family, marriage and sexual orientation.',
      anchors: 'o1-p185, o2-p81',
    },
    {
      text: 'Privacy is not absolute. In the plurality opinion, a State intrusion must rest on a law, pursue a legitimate aim, and be proportionate to that aim.',
      anchors: 'o1-p185',
    },
  ],
  obiter: [
    { text: 'The four majority judgments in ADM Jabalpur were "seriously flawed", and the plurality expressly disapproved them.', anchors: 'o1-p119' },
    { text: 'Kaul J. discussed a possible "right to be forgotten", drawing on the European Union’s data protection regulation.', anchors: 'o6-p69' },
    { text: 'A data protection law needs a careful balance between privacy and legitimate State interests; the Court noted that the Union had constituted an expert committee.', anchors: 'o1-p179, o1-p185' },
  ],
}

async function setCase(payload: Payload, c: Case) {
  const found = await payload.find({ collection: 'judgments', where: { slug: { equals: c.slug } }, depth: 1, limit: 1, ...sys })
  const j = found.docs[0]
  if (!j) throw new Error(`${c.slug} is not imported yet. Run npm run import:sc first (see README).`)

  const existing = (j.citations ?? []).filter((x) => !c.citations.some((y) => y.text === x.text)).map(({ text, reporter }) => ({ text, reporter }))
  const presiding = c.presiding
    ? ((j.bench ?? []).find((b) => typeof b === 'object' && c.presiding!.test(b.name)) as { id: number } | undefined)?.id ?? null
    : null

  await payload.update({
    collection: 'judgments',
    id: j.id,
    data: { title: c.title, citations: [...c.citations, ...existing], presiding, visibility: c.publish ? 'published' : 'hidden' },
    ...sys,
  })
  return j.id
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('seed:dev never runs in production')
  const payload = await getPayload({ config: await config })

  const ids: number[] = []
  for (const c of CASES) {
    ids.push(await setCase(payload, c))
    console.log(`${c.publish ? 'published' : 'hidden   '}  ${c.title}`)
  }

  const subject = await payload.find({ collection: 'subjects', where: { slug: { equals: 'constitutional-law' } }, limit: 1, ...sys })
  const subjectId = subject.docs[0]?.id ?? (await payload.create({ collection: 'subjects', data: { name: 'Constitutional Law', slug: 'constitutional-law' }, ...sys })).id

  const trackData = {
    title: 'Constitutional Law',
    subject: subjectId,
    description: 'From Gopalan to Puttaswamy: how the Supreme Court read Part III and the limits of the amending power, in the order the law developed.',
    items: CASES.map((c, i) => ({ judgment: ids[i], note: c.note })),
  }
  const track = await payload.find({ collection: 'tracks', where: { slug: { equals: 'constitutional-law' } }, limit: 1, ...sys })
  if (track.docs[0]) await payload.update({ collection: 'tracks', id: track.docs[0].id, data: trackData, ...sys })
  else await payload.create({ collection: 'tracks', data: { ...trackData, slug: 'constitutional-law' }, ...sys })
  console.log('track      Constitutional Law (6 cases)')

  const putt = ids[CASES.length - 1]
  await payload.update({ collection: 'paragraphs', where: { judgment: { equals: putt } }, data: { isKey: false }, ...sys })
  await payload.update({ collection: 'paragraphs', where: { and: [{ judgment: { equals: putt } }, { anchor: { in: PUTTASWAMY_KEY } }] }, data: { isKey: true }, ...sys })
  const brief = await payload.find({ collection: 'briefs', where: { judgment: { equals: putt } }, limit: 1, ...sys })
  if (brief.docs[0]) await payload.update({ collection: 'briefs', id: brief.docs[0].id, data: PUTTASWAMY_BRIEF, ...sys })
  else await payload.create({ collection: 'briefs', data: { ...PUTTASWAMY_BRIEF, judgment: putt }, ...sys })
  console.log(`brief      Puttaswamy (AI draft, ${PUTTASWAMY_KEY.length} key paragraphs)`)

  // A local admin, only when .env asks for one (never committed).
  const email = process.env.SEED_ADMIN_EMAIL
  const password = process.env.SEED_ADMIN_PASSWORD
  if (email && password) {
    const found = await payload.find({ collection: 'staff', where: { email: { equals: email } }, limit: 1, ...sys })
    if (!found.docs[0]) await payload.create({ collection: 'staff', data: { email, password, name: 'Local admin', role: 'admin' }, ...sys })
    console.log(`staff      ${email} (admin, password from SEED_ADMIN_PASSWORD)`)
  }

  process.exit(0)
}

await main()
