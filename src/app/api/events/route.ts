import { NextResponse } from 'next/server'

import { auth } from '@/lib/auth/server'
import { parseEvent, recordEvent } from '@/lib/events'

/** Usage events from the reader pages. Silent 204 either way, so pages never wait on it. */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null)
  if (session) {
    const event = parseEvent(await req.json().catch(() => null))
    if (event) await recordEvent(session.user.id, event).catch(() => false)
  }
  return new NextResponse(null, { status: 204 })
}
