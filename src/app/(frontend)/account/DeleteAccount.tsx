'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import { authClient } from '@/lib/auth/client'

/**
 * Deletes the reader's account and everything under it (saves, notes, consent, events).
 * Readers with a password confirm with it; Google-only readers need a recent sign-in.
 */
export function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (f.get('confirm') !== 'DELETE') return setError('Type DELETE to confirm.')
    setBusy(true)
    setError('')
    const res = await authClient.deleteUser(hasPassword ? { password: String(f.get('password') ?? '') } : {})
    setBusy(false)
    if (res.error) {
      if (res.error.code === 'INVALID_PASSWORD') return setError('That password is not right.')
      if (res.error.code === 'SESSION_EXPIRED') return setError('For your safety, sign out and sign in again, then delete the account.')
      return setError('That did not work. Try again in a moment.')
    }
    router.replace('/?deleted=1')
    router.refresh()
  }

  if (!open) {
    return (
      <button type="button" className="btn btn-secondary btn-danger" onClick={() => setOpen(true)}>
        Delete my account
      </button>
    )
  }
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="stack panel">
      <p>
        This deletes your account, saved cases, notes and usage history straight away. It can&rsquo;t be undone. Download your data first if you
        want a copy.
      </p>
      {hasPassword && (
        <div className="field">
          <label htmlFor="del-password">Your password</label>
          <input id="del-password" name="password" type="password" autoComplete="current-password" required />
        </div>
      )}
      <div className="field">
        <label htmlFor="del-confirm">Type DELETE to confirm</label>
        <input id="del-confirm" name="confirm" autoComplete="off" required />
      </div>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <div className="account-actions">
        <button className="btn btn-primary btn-danger" type="submit" disabled={busy}>
          {busy ? 'Deleting…' : 'Delete my account'}
        </button>
        <button type="button" className="link-button" onClick={() => setOpen(false)}>
          Keep my account
        </button>
      </div>
    </form>
  )
}
