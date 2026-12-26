'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'

import { authClient } from '@/lib/auth/client'

export function ResetForm({ token }: { token: string }) {
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const password = String(f.get('password') ?? '')
    const again = String(f.get('again') ?? '')
    if (password.length < 10) return setError('Use at least 10 characters.')
    if (password !== again) return setError('The two passwords are different.')
    setBusy(true)
    setError('')
    const res = await authClient.resetPassword({ newPassword: password, token })
    setBusy(false)
    if (res.error) return setError(res.error.code === 'INVALID_TOKEN' ? 'This link has expired. Ask for a new one.' : 'That did not work. Try again in a moment.')
    setDone(true)
  }

  if (done) {
    return (
      <div className="stack">
        <p className="alert" role="status">
          Your password has been changed.
        </p>
        <Link className="btn btn-primary" href="/sign-in">
          Sign in
        </Link>
      </div>
    )
  }
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="stack">
      <div className="field">
        <label htmlFor="password">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      <div className="field">
        <label htmlFor="again">New password again</label>
        <input id="again" name="again" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Please wait…' : 'Change password'}
      </button>
    </form>
  )
}
