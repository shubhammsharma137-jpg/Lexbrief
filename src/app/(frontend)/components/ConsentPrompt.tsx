'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { setUsageConsent } from '../library/actions'

/** Asked once of signed-in readers. Not a modal: reading carries on underneath. */
export function ConsentPrompt() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const decide = (yes: boolean) =>
    start(async () => {
      await setUsageConsent(yes)
      router.refresh()
    })

  return (
    <section className="consent" aria-labelledby="consent-title">
      <div className="wrap consent-inner">
        <div>
          <h2 id="consent-title">Help us learn whether LexBrief works</h2>
          <p>
            May we record when you open a brief, jump to a paragraph or finish a case? It stays with LexBrief, is never
            shared, and you can change your mind in your library. <Link href="/privacy">Privacy notice</Link>
          </p>
        </div>
        <div className="consent-actions">
          <button type="button" className="btn btn-primary" disabled={pending} onClick={() => decide(true)}>
            Yes, record
          </button>
          <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => decide(false)}>
            No thanks
          </button>
        </div>
      </div>
    </section>
  )
}
