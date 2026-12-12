'use client'

import { useState, type FormEvent } from 'react'

/** "Report an error" on every brief. Posts to the error-reports collection (create is public). */
export function ReportError({ judgmentId }: { judgmentId: number }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const message = String(form.get('message') ?? '').trim()
    if (message.length < 5) {
      setError('Tell us what is wrong in a few words.')
      return
    }
    setError('')
    setState('sending')
    const res = await fetch('/api/error-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ judgment: judgmentId, anchor: String(form.get('anchor') ?? '').trim() || undefined, message }),
    }).catch(() => null)
    setState(res?.ok ? 'sent' : 'failed')
  }

  if (state === 'sent') return <p className="alert">Thank you. A reviewer will check it against the judgment.</p>

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="report-anchor">Paragraph (optional)</label>
        <input id="report-anchor" name="anchor" placeholder="e.g. o1-p12" />
      </div>
      <div className={error ? 'field has-error' : 'field'} style={{ marginTop: 12 }}>
        <label htmlFor="report-message">What is wrong?</label>
        <textarea id="report-message" name="message" rows={3} aria-describedby="report-hint" />
        <span className="hint" id="report-hint">
          {error || 'A wrong date, a misread word, a missing paragraph…'}
        </span>
      </div>
      <button className="btn btn-primary" type="submit" disabled={state === 'sending'} style={{ marginTop: 12 }}>
        {state === 'sending' ? 'Sending…' : 'Send report'}
      </button>
      {state === 'failed' && <p className="hint" role="alert">That did not send. Try again in a moment.</p>}
    </form>
  )
}
