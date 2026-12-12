'use client'

import { useEffect } from 'react'

import { track } from '@/lib/events/client'

/**
 * Usage events for one case: brief_view on open, paragraph_view on each jump to an
 * anchor, case_finished once the end of the brief has been on screen. Rendered only
 * for readers who have consented.
 */
export function CaseTracker({ judgmentId }: { judgmentId: number }) {
  useEffect(() => {
    track({ kind: 'brief_view', judgmentId })

    const onHash = () => {
      const anchor = window.location.hash.slice(1)
      if (/^o\d+-p\d+$/.test(anchor)) track({ kind: 'paragraph_view', judgmentId, anchor })
    }
    onHash()
    window.addEventListener('hashchange', onHash)

    let done = false
    const end = document.getElementById('brief-end')
    const io = end
      ? new IntersectionObserver((entries) => {
          if (!done && entries.some((e) => e.isIntersecting)) {
            done = true
            track({ kind: 'case_finished', judgmentId })
            io?.disconnect()
          }
        })
      : null
    if (end) io!.observe(end)

    return () => {
      window.removeEventListener('hashchange', onHash)
      io?.disconnect()
    }
  }, [judgmentId])
  return null
}
