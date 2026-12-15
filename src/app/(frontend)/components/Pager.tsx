import Link from 'next/link'

/** Previous / next for a paged list. `href(page)` builds each link with the current filters. */
export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 ? (
        <Link className="btn btn-secondary" href={href(page - 1)} rel="prev">
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="tnum">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link className="btn btn-secondary" href={href(page + 1)} rel="next">
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}
