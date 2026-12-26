import React from 'react'
import Link from 'next/link'

import { getReader } from '@/lib/auth/session'
import { getConsent, NOTICE_VERSION } from '@/lib/events'
import { BrowseTabs } from './components/BrowseTabs'
import { ConsentPrompt } from './components/ConsentPrompt'
import { HeaderSearch } from './components/HeaderSearch'
import { SessionStart } from './components/SessionStart'
import { Hind, Noto_Sans } from 'next/font/google'
import { siteUrl } from '@/lib/site'

import './styles.css'

const head = Hind({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-head',
})

const read = Noto_Sans({
  subsets: ['latin'],
  weight: ['400', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-read',
})

const description = 'Supreme Court of India judgments with two-minute audio briefs, verified structured briefs and the full text.'

export const metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'LexBrief', template: '%s · LexBrief' },
  description,
  applicationName: 'LexBrief',
  openGraph: { type: 'website', siteName: 'LexBrief', locale: 'en_IN', title: 'LexBrief', description },
  twitter: { card: 'summary_large_image' },
  // Staging and local servers are never indexed; production robots.txt opens the reader pages.
  robots: process.env.APP_ENV === 'production' ? undefined : { index: false, follow: false },
}

export const viewport = { themeColor: '#140707' }

export default async function RootLayout(props: { children: React.ReactNode }) {
  const reader = await getReader()
  const consent = reader ? await getConsent(reader.id) : null
  const askConsent = Boolean(reader) && (!consent || consent.noticeVersion !== NOTICE_VERSION)
  const { children } = props

  return (
    <html lang="en-IN" className={`${head.variable} ${read.variable}`}>
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <div className="topbar">
          <div className="wrap">
            <span>Supreme Court of India · landmark judgments</span>
            <span>Text from the official record · briefs checked by legal reviewers</span>
          </div>
        </div>
        <header className="site-header">
          <div className="wrap">
            <Link href="/" className="wordmark" aria-label="LexBrief home">
              Lex<b>Brief</b>
            </Link>
            <HeaderSearch />
            <div className="header-account">
              {reader ? (
                <Link className="btn btn-secondary" href="/library">
                  Library
                </Link>
              ) : (
                <Link className="btn btn-primary" href="/sign-in">
                  Sign in
                </Link>
              )}
            </div>
          </div>
          <BrowseTabs />
        </header>
        {askConsent && <ConsentPrompt />}
        {consent?.usageEvents && <SessionStart />}
        <main id="content">{children}</main>
        <footer className="site-footer">
          <div className="wrap">
            <div className="footer-grid">
              <div>
                <Link href="/" className="wordmark">
                  Lex<b>Brief</b>
                </Link>
                <p className="disclaimer">
                  A research aid for law students, not legal advice. Every brief is labelled either
                  &ldquo;AI draft&rdquo; or &ldquo;Verified&rdquo; by a legal reviewer.
                </p>
              </div>
              <div>
                <h2>Study</h2>
                <ul>
                  <li>
                    <Link href="/playlists">Playlists</Link>
                  </li>
                  <li>
                    <Link href="/topics">Topics</Link>
                  </li>
                  <li>
                    <Link href="/judges">Judges</Link>
                  </li>
                  <li>
                    <Link href="/cases">All cases</Link>
                  </li>
                </ul>
              </div>
              <div>
                <h2>About</h2>
                <ul>
                  <li>
                    <Link href="/sources">Sources and licence</Link>
                  </li>
                  <li>
                    <Link href="/privacy">Privacy</Link>
                  </li>
                </ul>
              </div>
            </div>
            <div className="footer-base">
              <span>Judgment text: Supreme Court of India, via the AWS Open Data mirror (CC BY 4.0).</span>
              <span>© 2026 LexBrief</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}
