import type { Metadata } from 'next'
import Link from 'next/link'

import { ResetForm } from './ResetForm'

export const metadata: Metadata = { title: 'Choose a new password' }

type Props = { searchParams: Promise<{ token?: string; error?: string }> }

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token, error } = await searchParams
  const usable = Boolean(token) && !error
  return (
    <div className="wrap narrow">
      <header className="page-head">
        <p className="eyebrow">Password</p>
        <h1>{usable ? 'Choose a new password' : 'This link has expired'}</h1>
        <p className="standfirst">
          {usable ? 'At least 10 characters. You will be signed out on other devices.' : 'Reset links work once, for one hour.'}
        </p>
      </header>
      <section className="panel">
        {usable ? (
          <ResetForm token={token!} />
        ) : (
          <Link className="btn btn-primary" href="/forgot-password">
            Send a new link
          </Link>
        )}
      </section>
    </div>
  )
}
