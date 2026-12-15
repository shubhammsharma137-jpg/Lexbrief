import type { Metadata } from 'next'

import { caseFiltersQuery, filterOptions, findCases, parseCaseFilters } from '@/lib/content/browse'
import { CaseFilters } from '../components/CaseFilters'
import { CaseList } from '../components/CaseList'
import { Pager } from '../components/Pager'

export const metadata: Metadata = { title: 'Cases' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function CasesPage({ searchParams }: Props) {
  const filters = parseCaseFilters(await searchParams)
  const [result, options] = await Promise.all([findCases(filters), filterOptions()])
  const offset = (result.page - 1) * 20

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Cases</p>
        <h1>Every published judgment</h1>
        <p className="standfirst">
          Filter by court, judge, topic or year. Each case is published only after a legal reviewer has checked its text.
        </p>
      </header>
      <section className="section wrap" aria-labelledby="cases-count">
        <CaseFilters action="/cases" filters={filters} options={options} />
        <div className="section-head">
          <h2 id="cases-count" aria-live="polite">
            {result.total} {result.total === 1 ? 'case' : 'cases'}
          </h2>
        </div>
        {result.total === 0 ? (
          <p className="empty">No published case matches these filters. Remove one, or clear them all.</p>
        ) : (
          <CaseList cases={result.cases} offset={offset} />
        )}
        <Pager page={result.page} pages={result.pages} href={(p) => `/cases${caseFiltersQuery(filters, { page: p })}`} />
      </section>
    </>
  )
}
