'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/admin', label: 'Desk' },
  { href: '/admin/review-queue', label: 'Review queue' },
  { href: '/admin/usage-report', label: 'Usage report' },
]

/** LexBrief's own staff pages, above the collection groups in the sidebar. */
export function NavLinks() {
  const path = usePathname()
  return (
    <nav className="lb-nav" aria-label="Workspace">
      {LINKS.map((l) => {
        const current = l.href === '/admin' ? path === '/admin' : path?.startsWith(l.href)
        return (
          <Link key={l.href} href={l.href} className={current ? 'nav__link active' : 'nav__link'} aria-current={current ? 'page' : undefined}>
            {l.label}
          </Link>
        )
      })}
    </nav>
  )
}
