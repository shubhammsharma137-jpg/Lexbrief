import { NextResponse, type NextRequest } from 'next/server'

import { clientIp, RateLimiter, ruleFor } from '@/lib/rate-limit'

/**
 * Runs before matching requests: per-address rate limits on the public endpoints.
 * On in production, or anywhere with RATE_LIMIT=on (tests); RATE_LIMIT=off turns it off.
 */
const limiter = new RateLimiter()

function enabled(): boolean {
  if (process.env.RATE_LIMIT === 'off') return false
  return process.env.RATE_LIMIT === 'on' || process.env.NODE_ENV === 'production'
}

export function proxy(req: NextRequest) {
  if (!enabled()) return NextResponse.next()
  const path = req.nextUrl.pathname
  const found = ruleFor(path, req.method)
  if (!found) return NextResponse.next()
  const r = limiter.check(`${found.name}:${clientIp(req.headers)}`, found.rule)
  if (r.ok) return NextResponse.next()
  return NextResponse.json(
    { error: 'Too many requests. Please wait a little and try again.' },
    { status: 429, headers: { 'retry-after': String(r.retryAfterS) } },
  )
}

export const config = {
  matcher: ['/api/error-reports', '/api/account/export', '/api/events', '/api/paragraph', '/api/browse/:path*', '/search'],
}
