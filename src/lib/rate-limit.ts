/**
 * A fixed-window rate limiter kept in this server process. With one or two app servers
 * behind Cloudflare that is enough to stop a script hammering an endpoint; Cloudflare's
 * own rules are the first line. Move to Redis if there are ever more than a few servers.
 */
export type Rule = { limit: number; windowMs: number }
type Hit = { count: number; resetAt: number }

export class RateLimiter {
  private hits = new Map<string, Hit>()
  private sweptAt = 0

  constructor(private now: () => number = Date.now) {}

  /** Counts one request for `key`; says whether it is allowed and how long until the window resets. */
  check(key: string, rule: Rule): { ok: boolean; remaining: number; retryAfterS: number } {
    const t = this.now()
    this.sweep(t)
    let hit = this.hits.get(key)
    if (!hit || hit.resetAt <= t) {
      hit = { count: 0, resetAt: t + rule.windowMs }
      this.hits.set(key, hit)
    }
    hit.count++
    return { ok: hit.count <= rule.limit, remaining: Math.max(0, rule.limit - hit.count), retryAfterS: Math.ceil((hit.resetAt - t) / 1000) }
  }

  private sweep(t: number) {
    if (t - this.sweptAt < 60_000) return
    this.sweptAt = t
    for (const [k, h] of this.hits) if (h.resetAt <= t) this.hits.delete(k)
  }
}

/** The reader's address: Cloudflare's header first, then the proxy's. */
export function clientIp(headers: Headers): string {
  return (
    headers.get('cf-connecting-ip') ||
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    'unknown'
  )
}

/** Limits per endpoint, per address. Generous for reading; tight where a request writes or costs. */
export const RULES: { match: (path: string, method: string) => boolean; name: string; rule: Rule }[] = [
  { name: 'error-report', match: (p, m) => m === 'POST' && p === '/api/error-reports', rule: { limit: 5, windowMs: 60 * 60_000 } },
  { name: 'export', match: (p) => p === '/api/account/export', rule: { limit: 5, windowMs: 60 * 60_000 } },
  { name: 'events', match: (p) => p === '/api/events', rule: { limit: 120, windowMs: 60_000 } },
  { name: 'paragraph', match: (p) => p === '/api/paragraph', rule: { limit: 120, windowMs: 60_000 } },
  { name: 'browse', match: (p) => p.startsWith('/api/browse/'), rule: { limit: 120, windowMs: 60_000 } },
  { name: 'search', match: (p) => p === '/search', rule: { limit: 60, windowMs: 60_000 } },
]

export function ruleFor(path: string, method: string) {
  return RULES.find((r) => r.match(path, method)) ?? null
}
