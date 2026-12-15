'use client'

import { Button, useDocumentInfo } from '@payloadcms/ui'
import Link from 'next/link'
import { useEffect, useState } from 'react'

type Drafting = { status?: 'queued' | 'running' | 'done' | 'failed' | null; requestedAt?: string | null; message?: string | null }
type State = { drafting: Drafting; briefId: number | null; briefStatus: string | null }

const LABEL: Record<string, string> = {
  queued: 'Waiting to start…',
  running: 'Drafting. This takes a minute or two for a long judgment.',
  done: 'Draft ready',
  failed: 'Draft failed',
}

async function loadState(id: string | number): Promise<State> {
  const [j, b] = await Promise.all([
    fetch(`/api/judgments/${id}?depth=0`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
    fetch(`/api/briefs?where[judgment][equals]=${id}&depth=0&limit=1`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
  ])
  const brief = b?.docs?.[0]
  return { drafting: j?.drafting ?? {}, briefId: brief?.id ?? null, briefStatus: brief?.status ?? null }
}

/**
 * "Draft with AI" in a judgment's sidebar (D10: drafts are made only on request).
 * Shows the last request's state and, once done, a link to the brief to review.
 */
export function DraftButton() {
  const { id } = useDocumentInfo()
  const [state, setState] = useState<State | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  // Bumping `tick` reloads the state; a response for an older tick is ignored.
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!id) return
    let live = true
    void loadState(id).then((s) => {
      if (live) setState(s)
    })
    return () => {
      live = false
    }
  }, [id, tick])

  const busy = state?.drafting.status === 'queued' || state?.drafting.status === 'running'
  useEffect(() => {
    if (!busy) return
    const t = setInterval(() => setTick((n) => n + 1), 4000)
    return () => clearInterval(t)
  }, [busy])

  if (!id) return null

  async function request() {
    setSending(true)
    setError(null)
    const res = await fetch('/api/drafts', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ judgmentId: Number(id) }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) setError(body.error ?? `Could not start the draft (${res.status}).`)
    setSending(false)
    setTick((n) => n + 1)
  }

  const d = state?.drafting ?? {}
  const reviewed = state?.briefStatus === 'verified' || state?.briefStatus === 'in_review'

  return (
    <div className="lb-draft" aria-live="polite">
      <p className="lb-draft-title">AI brief</p>
      {d.status && (
        <p className={`lb-draft-state lb-draft-state--${d.status}`}>
          {LABEL[d.status]}
          {d.message ? <span className="lb-draft-message">{d.message}</span> : null}
        </p>
      )}
      {error && (
        <p className="lb-draft-state lb-draft-state--failed" role="alert">
          {error}
        </p>
      )}
      {state?.briefId && (
        <p className="lb-draft-link">
          <Link href={`/admin/collections/briefs/${state.briefId}`}>Open the brief</Link>
        </p>
      )}
      {!reviewed && (
        <Button buttonStyle={state?.briefId ? 'secondary' : 'primary'} size="small" disabled={busy || sending || !state} onClick={request} margin={false}>
          {sending ? 'Starting…' : state?.briefId ? 'Draft again with AI' : 'Draft with AI'}
        </Button>
      )}
      {reviewed && <p className="lb-muted">The brief is with a reviewer, so it is not redrafted.</p>}
    </div>
  )
}
