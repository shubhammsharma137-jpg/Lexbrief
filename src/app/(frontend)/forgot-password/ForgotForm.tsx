'use client'

import { useState, type FormEvent } from 'react'

import { authClient } from '@/lib/auth/client'

export function ForgotForm() {
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim()
    if (!email) return setError('Enter your email address.')
    setBusy(true)
    setError('')
    const res = await authClient.requestPasswordReset({ email, redirectTo: '/reset-password' })
    setBusy(false)
    // The same answer whether or not the address has an account, so the form can't be used to find out.
    if (res.error && res.error.status === 429) return setError('Too many attempts. Try again in an hour.')
    setSent(true)
  }

  if (sent) {
    return (
      <p className="alert" role="status">
        If that email has a LexBrief account, a reset link is on its way. Check your spam folder if it hasn&rsquo;t arrived in a few minutes.
      </p>
    )
  }
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="stack">
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Please wait…' : 'Send reset link'}
      </button>
    </form>
  )
}
