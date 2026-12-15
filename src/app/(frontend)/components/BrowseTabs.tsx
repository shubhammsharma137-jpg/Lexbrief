'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { Icon, type IconName } from './Icon'

const TABS: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: '/', label: 'All', icon: 'all', match: (p: string) => p === '/' || p.startsWith('/search') },
  { href: '/courts', label: 'Courts', icon: 'court', match: (p: string) => p.startsWith('/courts') },
  { href: '/judges', label: 'Judges', icon: 'judge', match: (p: string) => p.startsWith('/judges') },
  { href: '/cases', label: 'Cases', icon: 'case', match: (p: string) => p.startsWith('/cases') || p.startsWith('/judgments') },
  { href: '/playlists', label: 'Playlists', icon: 'playlist', match: (p: string) => p.startsWith('/playlists') || p.startsWith('/tracks') },
  { href: '/topics', label: 'Topics', icon: 'topic', match: (p: string) => p.startsWith('/topics') },
  { href: '/account', label: 'Account', icon: 'account', match: (p: string) => ['/account', '/library', '/sign-in'].some((x) => p.startsWith(x)) },
]

/**
 * The browse tabs under the header. These are links to pages, so this is a nav with
 * aria-current, not an ARIA tablist (that pattern is for panels inside one page).
 */
export function BrowseTabs() {
  const path = usePathname() ?? '/'
  const list = useRef<HTMLUListElement>(null)

  // On a phone the strip scrolls sideways: keep the current tab in view (e.g. Account).
  useEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (current && list.current) list.current.scrollLeft = Math.max(0, current.offsetLeft - 20)
  }, [path])

  return (
    <nav className="browse-tabs" aria-label="Browse">
      <div className="wrap">
        <ul ref={list}>
          {TABS.map((t) => {
            const current = t.match(path)
            return (
              <li key={t.href}>
                <Link href={t.href} aria-current={current ? 'page' : undefined}>
                  <Icon name={t.icon} size={18} />
                  <span>{t.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}
