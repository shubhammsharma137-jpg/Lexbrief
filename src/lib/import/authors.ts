/**
 * Links an opinion's author line ("D.Y. Chandrachud, J") to a judge on the bench
 * ("Dr D.Y. Chandrachud"). Reports spell names inconsistently (initials with or without
 * dots, "Dr", "Justice"), so names are compared by surname first, then by initials.
 * Returns null when no bench judge, or more than one, fits: a wrong author is worse than none.
 */
export type BenchJudge = { id: number; name: string }

const TITLES = /^(dr|justice|mr|mrs|ms|hon'?ble|chief)$/

function parts(name: string): { surname: string; initials: string } {
  const words = name
    .replace(/,\s*(c\.?\s*j\.?|j\.?|jj\.?)\s*$/i, '')
    .replace(/\./g, '. ')
    .toLowerCase()
    .split(/[\s.]+/)
    .filter((w) => w && !TITLES.test(w))
  const surname = words.at(-1) ?? ''
  return { surname, initials: words.slice(0, -1).map((w) => w[0]).join('') }
}

export function matchAuthor(author: string, bench: BenchJudge[]): number | null {
  if (!author || author === 'Order of the Court') return null
  const a = parts(author)
  if (!a.surname) return null
  const sameSurname = bench.filter((j) => parts(j.name).surname === a.surname)
  if (sameSurname.length === 1) return sameSurname[0].id
  // Two judges share a surname (it happens): the initials decide.
  const exact = sameSurname.filter((j) => parts(j.name).initials === a.initials)
  return exact.length === 1 ? exact[0].id : null
}

/**
 * Fills in missing opinion authors on judgments already imported, from each judgment's
 * bench. Opinions that already have an author are left alone (staff may have set them).
 */
export async function linkOpinionAuthors(
  payload: import('payload').Payload,
  { dryRun = false } = {},
): Promise<{ linked: { judgment: string; opinion: string; judge: string }[]; unmatched: { judgment: string; opinion: string }[] }> {
  const sys = { overrideAccess: true } as const
  const linked: { judgment: string; opinion: string; judge: string }[] = []
  const unmatched: { judgment: string; opinion: string }[] = []
  const opinions = await payload.find({ collection: 'opinions', depth: 0, pagination: false, ...sys })
  const benches = new Map<number, { title: string; bench: BenchJudge[] }>()
  for (const o of opinions.docs) {
    if ((o.authors ?? []).length > 0 || !o.label || o.label === 'Order of the Court' || o.label.startsWith('Judgment')) continue
    const jid = typeof o.judgment === 'object' ? o.judgment.id : o.judgment
    if (!benches.has(jid)) {
      const j = await payload.findByID({ collection: 'judgments', id: jid, depth: 1, ...sys })
      const bench = (j.bench ?? []).flatMap((b) => (typeof b === 'object' ? [{ id: b.id, name: b.name }] : []))
      benches.set(jid, { title: j.title, bench })
    }
    const { title, bench } = benches.get(jid)!
    const id = matchAuthor(o.label, bench)
    if (id === null) {
      unmatched.push({ judgment: title, opinion: o.label })
      continue
    }
    linked.push({ judgment: title, opinion: o.label, judge: bench.find((b) => b.id === id)!.name })
    if (!dryRun) await payload.update({ collection: 'opinions', id: o.id, data: { authors: [id] }, ...sys })
  }
  return { linked, unmatched }
}
