import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { caseFiltersQuery, filterOptions, findCases, getTopic, listPlaylists, parseCaseFilters } from '@/lib/content/browse'
import { CaseFilters } from '../../components/CaseFilters'
import { CaseList } from '../../components/CaseList'
import { Pager } from '../../components/Pager'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = await getTopic((await params).slug)
  return { title: topic ? topic.name : 'Topic not found' }
}

export default async function TopicPage({ params, searchParams }: Props) {
  const { slug } = await params
  const topic = await getTopic(slug)
  if (!topic) notFound()
  const filters = { ...parseCaseFilters(await searchParams), topic: slug }
  const [result, options, playlists] = await Promise.all([findCases(filters), filterOptions(), listPlaylists({ topic: slug })])
  const action = `/topics/${slug}`

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Topic</p>
        <h1>{topic.name}</h1>
        {topic.description && <p className="standfirst">{topic.description}</p>}
      </header>
      {playlists.length > 0 && (
        <section className="section wrap" aria-labelledby="topic-playlists">
          <div className="section-head">
            <h2 id="topic-playlists">Playlists</h2>
          </div>
          <ol className="casebook">
            {playlists.map((p) => (
              <li key={p.slug}>
                <Link className="case-row case-row-plain" href={`/playlists/${p.slug}`}>
                  <span className="case-title">{p.name}</span>
                  <span className="case-side tnum">
                    {p.cases} {p.cases === 1 ? 'case' : 'cases'}
                  </span>
                  {p.description && <span className="case-meta">{p.description}</span>}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="section wrap" aria-labelledby="topic-cases">
        <CaseFilters action={action} filters={filters} options={options} fixed="topic" />
        <div className="section-head">
          <h2 id="topic-cases" aria-live="polite">
            {result.total} {result.total === 1 ? 'case' : 'cases'}
          </h2>
        </div>
        {result.total === 0 ? (
          <p className="empty">No published case in this topic matches these filters.</p>
        ) : (
          <CaseList cases={result.cases} offset={(result.page - 1) * 20} />
        )}
        <Pager page={result.page} pages={result.pages} href={(p) => `${action}${caseFiltersQuery({ ...filters, topic: undefined }, { page: p })}`} />
      </section>
    </>
  )
}
