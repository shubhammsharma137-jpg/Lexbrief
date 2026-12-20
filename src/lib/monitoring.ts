/**
 * Error reporting. Every error is logged as one JSON line (for `docker logs` and any log
 * service). With SENTRY_DSN set it is also sent to Sentry through its HTTP envelope API,
 * so the app needs no Sentry SDK. Reporting never throws: a broken reporter must not
 * break the request that failed.
 */
type Context = Record<string, string | number | boolean | null | undefined>

type Dsn = { url: string; auth: string }

export function parseDsn(dsn: string | undefined): Dsn | null {
  if (!dsn) return null
  try {
    const u = new URL(dsn)
    const project = u.pathname.replace(/^\/+/, '')
    if (!u.username || !project) return null
    return {
      url: `${u.protocol}//${u.host}/api/${project}/envelope/`,
      auth: `Sentry sentry_version=7, sentry_key=${u.username}, sentry_client=lexbrief/1.0`,
    }
  } catch {
    return null
  }
}

const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('')

/** Builds a Sentry envelope for one error event. */
export function envelope(err: Error, context: Context, now = new Date()): string {
  const event_id = hex(16)
  const event = {
    event_id,
    timestamp: now.toISOString(),
    platform: 'node',
    level: 'error',
    environment: process.env.APP_ENV || process.env.NODE_ENV || 'development',
    release: process.env.APP_VERSION || undefined,
    server_name: process.env.HOSTNAME || undefined,
    tags: Object.fromEntries(Object.entries(context).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])),
    exception: { values: [{ type: err.name, value: err.message, stacktrace: err.stack ? { frames: frames(err.stack) } : undefined }] },
  }
  return [JSON.stringify({ event_id, sent_at: now.toISOString() }), JSON.stringify({ type: 'event' }), JSON.stringify(event)].join('\n')
}

/** Sentry wants frames oldest first. */
function frames(stack: string) {
  return stack
    .split('\n')
    .slice(1)
    .map((line) => {
      const m = line.match(/at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/)
      return m ? { function: m[1] || '?', filename: m[2], lineno: Number(m[3]), colno: Number(m[4]) } : { function: line.trim() }
    })
    .reverse()
}

export async function reportError(error: unknown, context: Context = {}, f: typeof fetch = fetch): Promise<void> {
  const err = error instanceof Error ? error : new Error(String(error))
  try {
    console.error(JSON.stringify({ level: 'error', at: new Date().toISOString(), message: err.message, name: err.name, ...context, stack: err.stack?.split('\n').slice(0, 8).join('\n') }))
    const dsn = parseDsn(process.env.SENTRY_DSN)
    if (!dsn) return
    await f(dsn.url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-sentry-envelope', 'x-sentry-auth': dsn.auth },
      body: envelope(err, context),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Reporting must never break the request.
  }
}
