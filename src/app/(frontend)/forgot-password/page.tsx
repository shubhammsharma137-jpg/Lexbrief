import type { Metadata } from 'next'
import Link from 'next/link'

import { ForgotForm } from './ForgotForm'

export const metadata: Metadata = { title: 'Reset your password' }

export default function ForgotPasswordPage() {
  return (
    <div className="wrap narrow">
      <header className="page-head">
        <p className="eyebrow">Password</p>
        <h1>Reset your password</h1>
        <p className="standfirst">Enter the email you signed up with. We&rsquo;ll send a link that works for one hour.</p>
      </header>
      <section className="panel">
        <ForgotForm />
      </section>
      <p className="legal-note">
        Remembered it? <Link href="/sign-in">Sign in</Link>
      </p>
    </div>
  )
}
