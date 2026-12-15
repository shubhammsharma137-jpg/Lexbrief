import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { getReader } from '@/lib/auth/session'
import { formatDate } from '@/lib/content/format'
import { getConsent } from '@/lib/events'
import { listSaved } from '@/lib/library'
import { SignOut } from './SignOut'
import { UsageToggle } from './UsageToggle'

export const metadata: Metadata = { title: 'Your library' }
export const dynamic = 'force-dynamic'

export default async function LibraryPage() {
  const reader = await getReader()
  if (!reader) redirect('/sign-in?next=/library')
  const [saved, consent] = await Promise.all([listSaved(reader.id), getConsent(reader.id)])

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Library</p>
        <h1>{reader.name.split(' ')[0]}&rsquo;s cases</h1>
        <p className="standfirst">
          Signed in as {reader.email}. <SignOut />
        </p>
      </header>
      <section className="section wrap" aria-label="Saved cases">
        <div className="section-head">
          <h2>Saved</h2>
          <span className="case-side tnum">{saved.length}</span>
        </div>
        {saved.length === 0 ? (
          <div className="empty">
            <p>Nothing saved yet. Open a case and choose &ldquo;Save to library&rdquo;.</p>
            <p>
              <Link href="/playlists/constitutional-law">Start with the Constitutional Law playlist</Link>
            </p>
          </div>
        ) : (
          <ol className="casebook">
            {saved.map((s, i) => (
              <li key={s.judgmentId}>
                <Link className="case-row" href={`/judgments/${s.slug}`}>
                  <span className="case-num tnum" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="case-title">{s.title}</span>
                  <span className="case-side tnum">{s.notes > 0 ? `${s.notes} ${s.notes === 1 ? 'note' : 'notes'}` : ''}</span>
                  <span className="case-meta tnum">
                    Decided {formatDate(s.decisionDate)} · saved {formatDate(s.savedAt.toISOString())}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className="section wrap" aria-labelledby="privacy-title">
        <div className="section-head">
          <h2 id="privacy-title">Privacy</h2>
        </div>
        <UsageToggle on={Boolean(consent?.usageEvents)} />
      </section>
    </>
  )
}
