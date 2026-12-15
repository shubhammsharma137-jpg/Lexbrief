import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { caseFiltersQuery, filterOptions, findCases, getJudge, listJudges, parseCaseFilters } from '@/lib/content/browse'
import { BenchGrid } from '../../components/BenchGrid'
import { JudgeAvatar, PortraitCredit } from '../../components/JudgeAvatar'
import { CaseFilters } from '../../components/CaseFilters'
import { CaseList } from '../../components/CaseList'
import { Pager } from '../../components/Pager'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const judge = await getJudge((await params).slug)
  return { title: judge ? `${judge.name}, J.` : 'Judge not found' }
}

export default async function JudgePage({ params, searchParams }: Props) {
  const { slug } = await params
  const judge = await getJudge(slug)
  if (!judge) notFound()
  const filters = { ...parseCaseFilters(await searchParams), judge: slug }
  const [result, options, all, everyone] = await Promise.all([findCases(filters), filterOptions(), findCases({ judge: slug }, 10_000), listJudges()])
  const bySlug = new Map(everyone.map((j) => [j.slug, j]))
  const action = `/judges/${slug}`

  // Who this judge sat with most often, across all their published cases.
  const together = new Map<string, { name: string; slug: string; n: number }>()
  for (const c of all.cases)
    for (const b of c.bench)
      if (b.slug !== slug) together.set(b.slug, { ...b, n: (together.get(b.slug)?.n ?? 0) + 1 })
  const colleagues = [...together.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 6)

  return (
    <>
      <header className="page-head wrap">
        <figure className="page-head-figure">
          <JudgeAvatar name={judge.name} portrait={judge.portrait} size={112} />
          {judge.portrait && <PortraitCredit portrait={judge.portrait} />}
        </figure>
        <p className="eyebrow">Judge{judge.court ? ` · ${judge.court.name}` : ''}</p>
        <h1>{judge.name}</h1>
        <p className="standfirst tnum">
          Sat on {judge.cases} published {judge.cases === 1 ? 'case' : 'cases'}
          {judge.from ? `, ${judge.from === judge.to ? `in ${judge.from}` : `from ${judge.from} to ${judge.to}`}` : ''}
          {judge.wrote > 0 ? `, and wrote ${judge.wrote === 1 ? 'an opinion' : 'opinions'} in ${judge.wrote}` : ''}.
        </p>
      </header>
      <section className="section wrap" aria-labelledby="judge-cases">
        <CaseFilters action={action} filters={filters} options={options} fixed="judge" />
        <div className="section-head">
          <h2 id="judge-cases" aria-live="polite">
            {result.total} {result.total === 1 ? 'case' : 'cases'}
          </h2>
        </div>
        {result.total === 0 ? (
          <p className="empty">None of this judge&rsquo;s published cases matches these filters.</p>
        ) : (
          <CaseList cases={result.cases} offset={(result.page - 1) * 20} />
        )}
        <Pager page={result.page} pages={result.pages} href={(p) => `${action}${caseFiltersQuery({ ...filters, judge: undefined }, { page: p })}`} />
      </section>
      {colleagues.length > 0 && (
        <section className="section wrap" aria-labelledby="judge-colleagues">
          <div className="section-head">
            <h2 id="judge-colleagues">Often on the bench with</h2>
          </div>
          <BenchGrid
            judges={colleagues.map((c) => ({ slug: c.slug, name: c.name, portrait: bySlug.get(c.slug)?.portrait ?? null, note: `${c.n} ${c.n === 1 ? 'case' : 'cases'} together` }))}
          />
        </section>
      )}
    </>
  )
}
