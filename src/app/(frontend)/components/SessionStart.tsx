'use client'

import { useEffect } from 'react'

import { track } from '@/lib/events/client'

/** One session_start per browser session, for readers who have consented. */
export function SessionStart() {
  useEffect(() => {
    if (sessionStorage.getItem('lexbrief-session')) return
    sessionStorage.setItem('lexbrief-session', '1')
    track({ kind: 'session_start' })
  }, [])
  return null
}
