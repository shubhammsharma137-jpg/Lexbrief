'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'

import { createNote, removeNote, toggleSave } from '../../library/actions'

type Note = { id: number; anchor: string | null; body: string }
type Props = { judgmentId: number; slug: string; signedIn: boolean; saved: boolean; notes: Note[] }

/** Save and notes for a signed-in reader; a sign-in prompt otherwise. */
export function LibraryBlock({ judgmentId, slug, signedIn, saved, notes }: Props) {
  const router = useRouter()
  const [isSaved, setSaved] = useState(saved)
  const [pending, start] = useTransition()
  const [error, setError] = useState('')

  if (!signedIn) {
    return (
      <p className="aside-text">
        <Link href={`/sign-in?next=${encodeURIComponent(`/judgments/${slug}`)}`}>Sign in</Link> to save this case and keep notes on it.
      </p>
    )
  }

  function onNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const body = String(f.get('body') ?? '')
    const anchor = String(f.get('anchor') ?? '').trim() || null
    if (!body.trim()) return setError('Write something first.')
    setError('')
    start(async () => {
      const r = await createNote(judgmentId, body, anchor)
      if (!r.ok) return setError('That note did not save. Try again.')
      form.reset()
      router.refresh()
    })
  }

  return (
    <div className="stack">
      <button
        type="button"
        className={isSaved ? 'btn btn-secondary' : 'btn btn-primary'}
        aria-pressed={isSaved}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await toggleSave(judgmentId, !isSaved)
            if (r.ok) setSaved(!isSaved)
          })
        }
      >
        {isSaved ? 'Saved to library' : 'Save to library'}
      </button>

      {notes.length > 0 && (
        <ul className="notes">
          {notes.map((n) => (
            <li key={n.id}>
              {n.anchor && (
                <a className="note-anchor" href={`#${n.anchor}`}>
                  {n.anchor.replace(/^o(\d+)-p(\d+)$/, 'op. $1, para $2')}
                </a>
              )}
              <p>{n.body}</p>
              <button
                type="button"
                className="link-button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await removeNote(n.id)
                    router.refresh()
                  })
                }
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onNote} noValidate className="stack">
        <div className="field">
          <label htmlFor="note-body">Add a note</label>
          <textarea id="note-body" name="body" rows={3} maxLength={5000} />
        </div>
        <div className="field">
          <label htmlFor="note-anchor">Paragraph (optional)</label>
          <input id="note-anchor" name="anchor" placeholder="e.g. o1-p185" />
        </div>
        {error && (
          <p className="hint" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-secondary" type="submit" disabled={pending}>
          Add note
        </button>
      </form>
    </div>
  )
}
