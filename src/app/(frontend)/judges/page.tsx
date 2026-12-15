import type { Metadata } from 'next'
import Link from 'next/link'

import { type JudgeSummary, listCourts, listJudges } from '@/lib/content/browse'
import { JudgeAvatar } from '../components/JudgeAvatar'

export const metadata: Metadata = { title: 'Judges' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ q?: string; court?: string; sort?: string }> }

const yearSpan = (j: JudgeSummary) => (j.from && j.to ? (j.from === j.to ? String(j.from) : `${j.from}–${j.to}`) : '')

/** The surname's first letter, for the index headings ("K. Subba Rao" under R). */
function letterOf(name: string): string {
  const words = name.replace(/\b[A-Z]\.\s?/g, '').trim().split(/\s+/)
  return (words.at(-1)?.[0] ?? '#').toUpperCase()
}

export default async function JudgesPage({ searchParams }: Props) {
  const sp = await searchParams
  const q = (sp.q ?? '').trim().slice(0, 80)
  const court = sp.court && /^[a-z0-9-]+$/.test(sp.court) ? sp.court : undefined
  const sort = sp.sort === 'cases' ? 'cases' : 'name'
  const [judges, courts] = await Promise.all([listJudges({ q, court, sort }), listCourts()])

  const groups: [string, JudgeSummary[]][] = []
  if (sort === 'name') {
    for (const j of judges) {
      const l = letterOf(j.name)
      const g = groups.at(-1)
      if (g && g[0] === l) g[1].push(j)
      else groups.push([l, [j]])
    }
  } else groups.push(['', judges])

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Judges</p>
        <h1>Judges on the published benches</h1>
        <p className="standfirst">Find a judge to see every published case they sat on, by surname as in a law report&rsquo;s index.</p>
      </header>
      <section className="section wrap" aria-labelledby="judges-count">
        <form className="filters-form filters-inline" action="/judges" method="get" role="search">
          <div className="field filters-wide">
            <label htmlFor="j-q">Judge&rsquo;s name</label>
            <input id="j-q" name="q" type="search" defaultValue={q} placeholder="e.g. Chandrachud" />
          </div>
          {courts.length > 1 && (
            <div className="field">
              <label htmlFor="j-court">Court</label>
              <select id="j-court" name="court" defaultValue={court ?? ''}>
                <option value="">Any</option>
                {courts.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="j-sort">Order</label>
            <select id="j-sort" name="sort" defaultValue={sort}>
              <option value="name">By surname</option>
              <option value="cases">Most cases first</option>
            </select>
          </div>
          <div className="filters-actions">
            <button className="btn btn-primary" type="submit">
              Show judges
            </button>
          </div>
        </form>
        <div className="section-head">
          <h2 id="judges-count" aria-live="polite">
            {judges.length} {judges.length === 1 ? 'judge' : 'judges'}
            {q ? ` matching “${q}”` : ''}
          </h2>
        </div>
        {judges.length === 0 ? (
          <p className="empty">No judge on a published bench matches &ldquo;{q}&rdquo;. Try the surname alone.</p>
        ) : (
          groups.map(([letter, list]) => (
            <div key={letter || 'all'} className="index-group">
              {letter && <h3 className="index-letter">{letter}</h3>}
              <ul className="casebook">
                {list.map((j) => (
                  <li key={j.slug}>
                    <Link className="case-row case-row-avatar" href={`/judges/${j.slug}`}>
                      <JudgeAvatar name={j.name} portrait={j.portrait} size={48} />
                      <span className="case-title">{j.name}</span>
                      <span className="case-side tnum">
                        {j.cases} {j.cases === 1 ? 'case' : 'cases'}
                      </span>
                      <span className="case-meta tnum">
                        {[j.court?.name, yearSpan(j), j.wrote > 0 ? `wrote ${j.wrote} ${j.wrote === 1 ? 'opinion' : 'opinions'}` : null].filter(Boolean).join(' · ')}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </>
  )
}
