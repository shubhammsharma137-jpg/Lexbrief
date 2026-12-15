import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { caseFiltersQuery, filterOptions, findCases, getCourt, listJudges, parseCaseFilters } from '@/lib/content/browse'
import { BenchGrid } from '../../components/BenchGrid'
import { CaseFilters } from '../../components/CaseFilters'
import { CourtDrawing } from '../../components/CourtDrawing'
import { CaseList } from '../../components/CaseList'
import { Pager } from '../../components/Pager'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const court = await getCourt((await params).slug)
  return { title: court ? court.name : 'Court not found' }
}

export default async function CourtPage({ params, searchParams }: Props) {
  const { slug } = await params
  const court = await getCourt(slug)
  if (!court) notFound()
  const filters = { ...parseCaseFilters(await searchParams), court: slug }
  const [result, options, judges] = await Promise.all([findCases(filters), filterOptions(), listJudges({ court: slug, sort: 'cases' })])
  const action = `/courts/${slug}`

  return (
    <>
      <header className="page-head wrap">
        <CourtDrawing slug={slug} name={court.name} className="page-head-drawing" />
        <p className="eyebrow">Court</p>
        <h1>{court.name}</h1>
        <p className="standfirst tnum">
          {court.cases} published {court.cases === 1 ? 'case' : 'cases'}, decided {court.from}–{court.to}, heard by {court.judges}{' '}
          {court.judges === 1 ? 'judge' : 'judges'}.
        </p>
      </header>
      <section className="section wrap" aria-labelledby="court-cases">
        <CaseFilters action={action} filters={filters} options={options} fixed="court" />
        <div className="section-head">
          <h2 id="court-cases" aria-live="polite">
            {result.total} {result.total === 1 ? 'case' : 'cases'}
          </h2>
        </div>
        {result.total === 0 ? (
          <p className="empty">No published case from this court matches these filters.</p>
        ) : (
          <CaseList cases={result.cases} offset={(result.page - 1) * 20} />
        )}
        <Pager page={result.page} pages={result.pages} href={(p) => `${action}${caseFiltersQuery({ ...filters, court: undefined }, { page: p })}`} />
      </section>
      <section className="section wrap" aria-labelledby="court-judges">
        <div className="section-head">
          <h2 id="court-judges">Most often on the bench</h2>
          <Link href={`/judges?court=${slug}`}>All {judges.length} judges</Link>
        </div>
        <BenchGrid judges={judges.slice(0, 8).map((j) => ({ slug: j.slug, name: j.name, portrait: j.portrait, note: `${j.cases} ${j.cases === 1 ? 'case' : 'cases'}` }))} />
      </section>
    </>
  )
}
