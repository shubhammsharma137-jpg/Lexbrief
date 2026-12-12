import { betterAuth } from 'better-auth'
import { describe, expect, it } from 'vitest'

import { pool } from '@/lib/auth/server'

/**
 * Eng review D7 proof: the Google callback rejects a state the server did not issue.
 * Uses a Better Auth instance with placeholder Google credentials; no request leaves
 * the machine because the state check fails before any token exchange.
 */
describe('Google sign-in callback', () => {
  it('rejects a mismatched state', async () => {
    const auth = betterAuth({
      baseURL: 'http://localhost:3999',
      basePath: '/api/reader-auth',
      secret: 'test-secret-test-secret-test-secret-00',
      database: pool,
      user: { modelName: 'reader' },
      session: { modelName: 'reader_session' },
      account: { modelName: 'reader_account' },
      verification: { modelName: 'reader_verification' },
      socialProviders: { google: { clientId: 'placeholder', clientSecret: 'placeholder' } },
    })
    const res = await auth.handler(
      new Request('http://localhost:3999/api/reader-auth/callback/google?state=forged-state&code=forged-code'),
    )
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toMatch(/error=/)
    expect(res.headers.get('set-cookie') ?? '').not.toMatch(/session_token=[^;]+/)
  })
})
