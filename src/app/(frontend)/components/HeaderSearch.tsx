/** Search with a scope, as in a library catalogue: everything, or one kind of record. */
export const SEARCH_SCOPES = [
  { value: 'all', label: 'All' },
  { value: 'cases', label: 'Cases' },
  { value: 'courts', label: 'Courts' },
  { value: 'judges', label: 'Judges' },
  { value: 'playlists', label: 'Playlists' },
  { value: 'topics', label: 'Topics' },
] as const

export type SearchScope = (typeof SEARCH_SCOPES)[number]['value']

export function HeaderSearch() {
  return (
    <form className="header-search" role="search" action="/search">
      <label htmlFor="header-scope" className="sr-only">
        Search in
      </label>
      <select id="header-scope" name="type" defaultValue="all">
        {SEARCH_SCOPES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <label htmlFor="header-q" className="sr-only">
        Search LexBrief
      </label>
      <input id="header-q" name="q" type="search" placeholder="Case, judge, topic or citation" required />
      <button className="btn btn-primary" type="submit">
        Search
      </button>
    </form>
  )
}
