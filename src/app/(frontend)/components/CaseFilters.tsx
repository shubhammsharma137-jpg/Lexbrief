import Link from 'next/link'

import { type CaseFilters as Filters, caseFiltersQuery, type FilterOptions } from '@/lib/content/browse'

type Fixed = 'court' | 'judge' | 'topic'

const SORT_LABELS = { newest: 'Newest first', oldest: 'Oldest first', title: 'Title A–Z' } as const

/**
 * Filter and sort for a list of cases. A plain GET form: it works without JavaScript,
 * and every filtered list has its own URL to share or bookmark. `fixed` names the
 * filter the page itself stands for (the court on a court page), which is not offered.
 */
export function CaseFilters({ action, filters, options, fixed }: { action: string; filters: Filters; options: FilterOptions; fixed?: Fixed }) {
  const name = (list: { slug: string; name: string }[], slug?: string) => list.find((x) => x.slug === slug)?.name ?? slug
  const chips: { label: string; remove: Partial<Filters> }[] = []
  if (filters.q) chips.push({ label: `“${filters.q}”`, remove: { q: undefined } })
  if (filters.court && fixed !== 'court') chips.push({ label: name(options.courts, filters.court)!, remove: { court: undefined } })
  if (filters.judge && fixed !== 'judge') chips.push({ label: name(options.judges, filters.judge)!, remove: { judge: undefined } })
  if (filters.topic && fixed !== 'topic') chips.push({ label: name(options.topics, filters.topic)!, remove: { topic: undefined } })
  if (filters.statute) chips.push({ label: name(options.statutes, filters.statute)!, remove: { statute: undefined } })
  if (filters.yearFrom || filters.yearTo)
    chips.push({ label: `${filters.yearFrom ?? 'Any year'} – ${filters.yearTo ?? 'now'}`, remove: { yearFrom: undefined, yearTo: undefined } })
  if (filters.verified) chips.push({ label: 'Verified briefs', remove: { verified: undefined } })
  if (filters.audio) chips.push({ label: 'With audio', remove: { audio: undefined } })

  // The page's own filter lives in its path (/courts/<slug>), not the query string.
  const own: Filters = fixed ? { ...filters, [fixed]: undefined } : filters
  const without = (remove: Partial<Filters>) => `${action}${caseFiltersQuery(own, { ...remove, page: undefined })}`
  const years = options.years

  return (
    <div className="filters">
      {chips.length > 0 && (
        <ul className="chips" aria-label="Filters in use">
          {chips.map((c) => (
            <li key={c.label}>
              <Link href={without(c.remove)} aria-label={`Remove filter: ${c.label}`}>
                {c.label} <span aria-hidden="true">×</span>
              </Link>
            </li>
          ))}
          <li>
            <Link className="chips-clear" href={action}>
              Clear all
            </Link>
          </li>
        </ul>
      )}
      <details className="filters-panel">
        <summary>
          Filter and sort
          {chips.length > 0 && <span className="filters-count">{chips.length} in use</span>}
        </summary>
        <form className="filters-form" action={action} method="get">
          <div className="field filters-wide">
            <label htmlFor="f-q">Title, party or citation</label>
            <input id="f-q" name="q" type="search" defaultValue={filters.q} placeholder="e.g. Maneka or (1978) 1 SCC 248" />
          </div>
          {fixed !== 'court' && options.courts.length > 1 && (
            <Select id="f-court" name="court" label="Court" value={filters.court} options={options.courts} />
          )}
          {fixed !== 'judge' && <Select id="f-judge" name="judge" label="Judge on the bench" value={filters.judge} options={options.judges} />}
          {fixed !== 'topic' && <Select id="f-topic" name="topic" label="Topic" value={filters.topic} options={options.topics} />}
          {options.statutes.length > 0 && <Select id="f-statute" name="statute" label="Statute" value={filters.statute} options={options.statutes} />}
          <fieldset className="filters-years">
            <legend>Decided between</legend>
            <div className="field">
              <label htmlFor="f-from">From year</label>
              <input id="f-from" name="from" type="number" inputMode="numeric" min={years?.from} max={years?.to} placeholder={years ? String(years.from) : ''} defaultValue={filters.yearFrom} />
            </div>
            <div className="field">
              <label htmlFor="f-to">To year</label>
              <input id="f-to" name="to" type="number" inputMode="numeric" min={years?.from} max={years?.to} placeholder={years ? String(years.to) : ''} defaultValue={filters.yearTo} />
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="f-sort">Sort</label>
            <select id="f-sort" name="sort" defaultValue={filters.sort ?? 'newest'}>
              {Object.entries(SORT_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="filters-checks">
            <label className="check">
              <input type="checkbox" name="verified" value="1" defaultChecked={filters.verified} /> Verified briefs only
            </label>
            <label className="check">
              <input type="checkbox" name="audio" value="1" defaultChecked={filters.audio} /> With audio
            </label>
          </div>
          <div className="filters-actions">
            <button className="btn btn-primary" type="submit">
              Show cases
            </button>
            <Link className="btn btn-quiet" href={action}>
              Clear all
            </Link>
          </div>
        </form>
      </details>
    </div>
  )
}

function Select({ id, name, label, value, options }: { id: string; name: string; label: string; value?: string; options: { slug: string; name: string; cases: number }[] }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} defaultValue={value ?? ''}>
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o.slug} value={o.slug}>
            {o.name} ({o.cases})
          </option>
        ))}
      </select>
    </div>
  )
}
