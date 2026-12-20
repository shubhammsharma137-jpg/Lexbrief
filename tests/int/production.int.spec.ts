import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { exportReaderData } from '@/lib/account'
import { auth, pool } from '@/lib/auth/server'
import { checkEnv } from '@/lib/env'
import { matchAuthor } from '@/lib/import/authors'
import { envelope, parseDsn, reportError } from '@/lib/monitoring'
import { clientIp, RateLimiter, ruleFor } from '@/lib/rate-limit'
import { configuredSiteUrl, siteUrl } from '@/lib/site'

const sys = { overrideAccess: true } as const

describe('rate limiter', () => {
  it('allows up to the limit in a window, then refuses until it resets', () => {
    let now = 0
    const l = new RateLimiter(() => now)
    const rule = { limit: 3, windowMs: 1000 }
    expect([1, 2, 3].map(() => l.check('a', rule).ok)).toEqual([true, true, true])
    const over = l.check('a', rule)
    expect(over.ok).toBe(false)
    expect(over.retryAfterS).toBe(1)
    expect(l.check('b', rule).ok).toBe(true) // another address has its own count
    now = 1000
    expect(l.check('a', rule).ok).toBe(true)
  })

  it('picks the rule by path and method, and reads the address from the proxy headers', () => {
    expect(ruleFor('/api/error-reports', 'POST')?.name).toBe('error-report')
    expect(ruleFor('/api/error-reports', 'GET')).toBeNull()
    expect(ruleFor('/api/browse/judges', 'GET')?.name).toBe('browse')
    expect(ruleFor('/judgments/x', 'GET')).toBeNull()
    expect(clientIp(new Headers({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1')
    expect(clientIp(new Headers({ 'x-forwarded-for': '3.3.3.3, 10.0.0.1' }))).toBe('3.3.3.3')
  })
})

describe('production settings check', () => {
  const good = {
    DATABASE_URL: 'postgres://x',
    PAYLOAD_SECRET: 'a'.repeat(40),
    BETTER_AUTH_SECRET: 'b'.repeat(40),
    AI_KEYS_SECRET: 'c'.repeat(40),
    NEXT_PUBLIC_SERVER_URL: 'https://lexbrief.in',
    MEDIA_STORAGE: 's3',
    S3_BUCKET: 'm',
    S3_ACCESS_KEY_ID: 'k',
    S3_SECRET_ACCESS_KEY: 's',
    MEDIA_PUBLIC_URL: 'https://media.lexbrief.in',
    RESEND_API_KEY: 'r',
    EMAIL_FROM: 'LexBrief <no-reply@lexbrief.in>',
    SENTRY_DSN: 'https://k@o1.ingest.sentry.io/1',
  }
  it('passes a complete production setup', () => {
    expect(checkEnv(good)).toEqual([])
  })
  it('flags missing secrets, placeholders, plain http and incomplete bucket settings', () => {
    const errors = checkEnv({ ...good, BETTER_AUTH_SECRET: undefined, AI_KEYS_SECRET: 'changeme', NEXT_PUBLIC_SERVER_URL: 'http://lexbrief.in', S3_BUCKET: '' })
      .filter((p) => p.level === 'error')
      .map((p) => p.message)
    expect(errors).toHaveLength(4)
    expect(errors.join('\n')).toMatch(/BETTER_AUTH_SECRET is not set/)
    expect(errors.join('\n')).toMatch(/AI_KEYS_SECRET must be a random value/)
    expect(errors.join('\n')).toMatch(/https:\/\//)
    expect(errors.join('\n')).toMatch(/S3_BUCKET/)
  })
})

describe('site address', () => {
  it('is read from the environment at run time, without a trailing slash', () => {
    expect(siteUrl({ NEXT_PUBLIC_SERVER_URL: 'https://lexbrief.in/' })).toBe('https://lexbrief.in')
    expect(siteUrl({})).toBe('http://localhost:3000')
    expect(configuredSiteUrl({})).toBeUndefined()
  })
})

describe('error reporting', () => {
  it('turns a Sentry DSN into its envelope endpoint', () => {
    expect(parseDsn('https://abc@o12.ingest.sentry.io/345')).toEqual({
      url: 'https://o12.ingest.sentry.io/api/345/envelope/',
      auth: 'Sentry sentry_version=7, sentry_key=abc, sentry_client=lexbrief/1.0',
    })
    expect(parseDsn('not a url')).toBeNull()
    expect(parseDsn(undefined)).toBeNull()
  })

  it('builds one event with the error and its tags', () => {
    const [head, item, body] = envelope(new Error('boom'), { path: '/x', job: undefined }).split('\n').map((l) => JSON.parse(l))
    expect(item).toEqual({ type: 'event' })
    expect(body.event_id).toBe(head.event_id)
    expect(body.exception.values[0]).toMatchObject({ type: 'Error', value: 'boom' })
    expect(body.tags).toEqual({ path: '/x' })
  })

  it('sends only with a DSN, and never throws', async () => {
    const before = process.env.SENTRY_DSN
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const f = vi.fn(async () => new Response(null, { status: 200 }))
    try {
      delete process.env.SENTRY_DSN
      await reportError(new Error('one'), {}, f as unknown as typeof fetch)
      expect(f).not.toHaveBeenCalled()
      process.env.SENTRY_DSN = 'https://abc@o12.ingest.sentry.io/345'
      await reportError(new Error('two'), { path: '/y' }, f as unknown as typeof fetch)
      expect(f).toHaveBeenCalledOnce()
      expect((f.mock.calls[0] as unknown[])[0]).toBe('https://o12.ingest.sentry.io/api/345/envelope/')
      await expect(reportError('three', {}, (async () => { throw new Error('offline') }) as unknown as typeof fetch)).resolves.toBeUndefined()
      expect(log).toHaveBeenCalled()
    } finally {
      log.mockRestore()
      if (before === undefined) delete process.env.SENTRY_DSN
      else process.env.SENTRY_DSN = before
    }
  })
})

describe('opinion authors', () => {
  const bench = [
    { id: 1, name: 'Dr D.Y. Chandrachud' },
    { id: 2, name: 'Y.V. Chandrachud' },
    { id: 3, name: 'R.F. Nariman' },
    { id: 4, name: 'Jasti Chelameswar' },
  ]
  it('matches by surname, then by initials when two judges share one', () => {
    expect(matchAuthor('R. F. Nariman, J', bench)).toBe(3)
    expect(matchAuthor('Chelameswar, J', bench)).toBe(4)
    expect(matchAuthor('Dr D. Y. Chandrachud, J', bench)).toBe(1)
    expect(matchAuthor('Y.V. Chandrachud, CJ', bench)).toBe(2)
  })
  it('gives no author rather than a wrong one', () => {
    expect(matchAuthor('Chandrachud, J', bench)).toBeNull()
    expect(matchAuthor('Kai~asam, J', bench)).toBeNull()
    expect(matchAuthor('Order of the Court', bench)).toBeNull()
  })
})

describe('reader account: reset, export, delete', () => {
  let payload: Payload
  const tag = `prod${Date.now()}`
  const email = `reader-${tag}@lexbrief.test`
  const other = `other-${tag}`
  const ids: Record<string, number> = {}
  const base = `${(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/+$/, '')}/api/reader-auth`
  let readerId = ''

  const call = (path: string, body: unknown, cookie = '') =>
    auth.handler(
      new Request(`${base}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: new URL(base).origin, ...(cookie ? { cookie } : {}) },
        body: JSON.stringify(body),
      }),
    )
  const cookieOf = (res: Response) =>
    res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ')

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const court = await payload.create({ collection: 'courts', data: { name: `Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })
    ids.court = court.id
    const j = await payload.create({ collection: 'judgments', data: { title: `Case ${tag}`, slug: `case-${tag}`, court: court.id, decisionDate: '2017-08-24', visibility: 'published' }, ...sys })
    ids.judgment = j.id
    await pool.query(`INSERT INTO reader (id, name, email, "emailVerified") VALUES ($1, $1, $2, false)`, [other, `${other}@lexbrief.test`])
  })

  afterAll(async () => {
    await pool.query(`DELETE FROM reader WHERE email = $1 OR id = $2`, [email, other])
    await payload.delete({ collection: 'judgments', id: ids.judgment, ...sys })
    await payload.delete({ collection: 'courts', id: ids.court, ...sys })
  })

  it('resets a forgotten password with the emailed link, and only once', async () => {
    const up = await call('/sign-up/email', { email, password: 'first-password-1', name: 'Test Reader' })
    expect(up.status).toBe(200)
    readerId = (await up.json()).user.id

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      expect((await call('/request-password-reset', { email, redirectTo: '/reset-password' })).status).toBe(200)
      const mail = warn.mock.calls.map((c) => String(c[0])).find((m) => m.includes('Reset your LexBrief password'))
      expect(mail).toBeDefined()
      const token = mail!.match(/reset-password\/([^?\s]+)/)![1]

      expect((await call('/reset-password', { newPassword: 'second-password-2', token })).status).toBe(200)
      expect((await call('/reset-password', { newPassword: 'third-password-3', token })).status).toBe(400)
    } finally {
      warn.mockRestore()
    }
    expect((await call('/sign-in/email', { email, password: 'first-password-1' })).status).toBe(401)
    expect((await call('/sign-in/email', { email, password: 'second-password-2' })).status).toBe(200)
  })

  it('exports only the reader’s own data, without sign-in secrets', async () => {
    await pool.query(`INSERT INTO library_saves (reader_id, judgment_id) VALUES ($1, $2), ($3, $2)`, [readerId, ids.judgment, other])
    await pool.query(`INSERT INTO library_notes (reader_id, judgment_id, anchor, body) VALUES ($1, $2, 'o1-p3', 'my note'), ($3, $2, null, 'not mine')`, [readerId, ids.judgment, other])
    await pool.query(`INSERT INTO reader_consent (reader_id, usage_events, notice_version) VALUES ($1, true, 'v1')`, [readerId])
    await pool.query(`INSERT INTO reader_events (reader_id, kind, judgment_id, anchor) VALUES ($1, 'brief_view', $2, null)`, [readerId, ids.judgment])

    const data = await exportReaderData(readerId)
    expect(data!.account).toMatchObject({ email, name: 'Test Reader', signInMethods: ['email and password'] })
    expect(data!.savedCases).toEqual([expect.objectContaining({ case: `case-${tag}` })])
    expect(data!.notes.map((n) => n.note)).toEqual(['my note'])
    expect(data!.consent).toMatchObject({ usageEvents: true, noticeVersion: 'v1' })
    expect(data!.usageEvents).toEqual([expect.objectContaining({ kind: 'brief_view', case: `case-${tag}` })])
    const { rows } = await pool.query(`SELECT password FROM reader_account WHERE "userId" = $1 AND "providerId" = 'credential'`, [readerId])
    expect(rows[0].password).toBeTruthy()
    expect(JSON.stringify(data)).not.toContain(rows[0].password)
    expect(JSON.stringify(data)).not.toMatch(/"(password|accessToken|refreshToken|idToken)"/)
    expect(await exportReaderData('nobody')).toBeNull()
  })

  it('deletes the account and everything under it, and nothing of anyone else', async () => {
    const signIn = await call('/sign-in/email', { email, password: 'second-password-2' })
    const cookie = cookieOf(signIn)
    expect((await call('/delete-user', { password: 'wrong-password-0' }, cookie)).status).toBe(400)
    expect((await call('/delete-user', { password: 'second-password-2' }, cookie)).status).toBe(200)

    for (const table of ['library_saves', 'library_notes', 'reader_consent', 'reader_events', 'reader_session', 'reader_account']) {
      const col = table.startsWith('reader_s') || table === 'reader_account' ? '"userId"' : 'reader_id'
      const { rowCount } = await pool.query(`SELECT 1 FROM ${table} WHERE ${col} = $1`, [readerId])
      expect(rowCount, table).toBe(0)
    }
    expect((await pool.query(`SELECT 1 FROM reader WHERE id = $1`, [readerId])).rowCount).toBe(0)
    expect((await pool.query(`SELECT 1 FROM library_saves WHERE reader_id = $1`, [other])).rowCount).toBe(1)
  })
})
