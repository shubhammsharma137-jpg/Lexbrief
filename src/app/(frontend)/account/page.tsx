import type { Metadata } from 'next'
import Link from 'next/link'

import { getReader } from '@/lib/auth/session'
import { formatDate } from '@/lib/content/format'
import { getConsent } from '@/lib/events'
import { listSaved } from '@/lib/library'
import { SignOut } from '../library/SignOut'
import { UsageToggle } from '../library/UsageToggle'
import { DeleteAccount } from './DeleteAccount'
import { pool } from '@/lib/db'

export const metadata: Metadata = { title: 'Account' }
export const dynamic = 'force-dynamic'

export default async function AccountPage() {
  const reader = await getReader()

  if (!reader) {
    return (
      <div className="wrap narrow">
        <header className="page-head">
          <p className="eyebrow">Account</p>
          <h1>Reading needs no account</h1>
          <p className="standfirst">
            Sign in to save cases to your library, keep notes against paragraphs and pick up a playlist where you left it.
          </p>
        </header>
        <section className="panel account-actions">
          <Link className="btn btn-primary" href="/sign-in?next=/account">
            Sign in
          </Link>
          <Link className="btn btn-secondary" href="/sign-in?new=1&next=/account">
            Create an account
          </Link>
        </section>
        <p className="legal-note">
          We store your name, email, saved cases and notes. See <Link href="/privacy">how LexBrief handles your data</Link>.
        </p>
      </div>
    )
  }

  const [saved, consent, password] = await Promise.all([
    listSaved(reader.id),
    getConsent(reader.id),
    pool.query(`SELECT 1 FROM reader_account WHERE "userId" = $1 AND "providerId" = 'credential'`, [reader.id]),
  ])
  const notes = saved.reduce((n, s) => n + s.notes, 0)

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Account</p>
        <h1>{reader.name}</h1>
        <p className="standfirst">
          Signed in as {reader.email}. <SignOut />
        </p>
      </header>
      <section className="section wrap" aria-labelledby="account-library">
        <div className="section-head">
          <h2 id="account-library">Your library</h2>
          <Link href="/library">Open library</Link>
        </div>
        <dl className="facts-list account-facts">
          <div>
            <dt>Saved cases</dt>
            <dd className="tnum">{saved.length}</dd>
          </div>
          <div>
            <dt>Notes</dt>
            <dd className="tnum">{notes}</dd>
          </div>
          <div>
            <dt>Last saved</dt>
            <dd className="tnum">{saved[0] ? `${saved[0].title}, ${formatDate(saved[0].savedAt.toISOString())}` : 'Nothing yet'}</dd>
          </div>
        </dl>
      </section>
      <section className="section wrap" aria-labelledby="account-privacy">
        <div className="section-head">
          <h2 id="account-privacy">Privacy</h2>
          <Link href="/privacy">Privacy notice</Link>
        </div>
        <UsageToggle on={Boolean(consent?.usageEvents)} />
      </section>
      <section className="section wrap" aria-labelledby="account-data">
        <div className="section-head">
          <h2 id="account-data">Your data</h2>
        </div>
        <p className="account-data-note">
          Download everything LexBrief holds about you as a file, or delete your account and all of it.
        </p>
        <div className="account-actions">
          <a className="btn btn-secondary" href="/api/account/export" download>
            Download my data
          </a>
          <DeleteAccount hasPassword={(password.rowCount ?? 0) > 0} />
        </div>
      </section>
    </>
  )
}
