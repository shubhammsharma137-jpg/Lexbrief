import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { getReader } from '@/lib/auth/session'
import { googleEnabled } from '@/lib/auth/server'
import { SignInForm } from './SignInForm'

export const metadata: Metadata = { title: 'Sign in' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ next?: string; new?: string }> }

/** Only same-site paths, so a crafted ?next= cannot send a reader elsewhere. */
function safeNext(next?: string): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/admin') ? next : '/library'
}

export default async function SignInPage({ searchParams }: Props) {
  const sp = await searchParams
  const next = safeNext(sp.next)
  if (await getReader()) redirect(next)
  const creating = sp.new === '1'

  return (
    <div className="wrap narrow">
      <header className="page-head">
        <p className="eyebrow">{creating ? 'New account' : 'Sign in'}</p>
        <h1>{creating ? 'Create your reading account' : 'Sign in to your library'}</h1>
        <p className="standfirst">Save cases and keep notes against paragraphs. Reading needs no account.</p>
      </header>
      <section className="panel">
        <SignInForm creating={creating} next={next} google={googleEnabled} />
      </section>
      <p className="legal-note">
        Staff sign in through the <Link href="/admin">editorial admin</Link>; reader accounts cannot open it.
      </p>
    </div>
  )
}
