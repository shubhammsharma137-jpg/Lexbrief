'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import { authClient } from '@/lib/auth/client'

type Props = { creating: boolean; next: string; google: boolean }

function messageFor(code?: string, fallback?: string): string {
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'That email and password do not match an account.'
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'An account with this email already exists. Sign in instead.'
    case 'PASSWORD_TOO_SHORT':
      return 'Use at least 10 characters for the password.'
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.'
    default:
      return fallback || 'That did not work. Try again in a moment.'
  }
}

export function SignInForm({ creating, next, google }: Props) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email') ?? '').trim()
    const password = String(f.get('password') ?? '')
    const name = String(f.get('name') ?? '').trim()
    if (creating && !name) return setError('Enter your name.')
    if (!email || !password) return setError('Enter your email and password.')
    setBusy(true)
    setError('')
    const res = creating
      ? await authClient.signUp.email({ email, password, name })
      : await authClient.signIn.email({ email, password })
    setBusy(false)
    if (res.error) return setError(messageFor(res.error.code, res.error.message))
    router.replace(next)
    router.refresh()
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="stack">
      {creating && (
        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" autoComplete="name" required />
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete={creating ? 'new-password' : 'current-password'} minLength={10} required aria-describedby="pw-hint" />
        {creating ? (
          <span className="hint" id="pw-hint">
            At least 10 characters.
          </span>
        ) : (
          <Link className="hint" id="pw-hint" href="/forgot-password">
            Forgot your password?
          </Link>
        )}
      </div>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}
      </button>
      {google && (
        <button
          className="btn btn-secondary"
          type="button"
          onClick={() => authClient.signIn.social({ provider: 'google', callbackURL: next })}
        >
          Continue with Google
        </button>
      )}
      <p className="switch">
        {creating ? (
          <>
            Already have an account? <Link href={`/sign-in?next=${encodeURIComponent(next)}`}>Sign in</Link>
          </>
        ) : (
          <>
            New to LexBrief? <Link href={`/sign-in?new=1&next=${encodeURIComponent(next)}`}>Create an account</Link>
          </>
        )}
      </p>
    </form>
  )
}
