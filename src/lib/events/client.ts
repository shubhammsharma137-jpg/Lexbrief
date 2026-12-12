'use client'

import type { EventInput } from './index'

/** Fire-and-forget. The server drops it unless the reader has consented. */
export function track(event: EventInput): void {
  const body = JSON.stringify(event)
  if (navigator.sendBeacon?.('/api/events', new Blob([body], { type: 'application/json' }))) return
  fetch('/api/events', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {})
}
