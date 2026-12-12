/**
 * Reader sign-in (eng review D7): Better Auth with its own tables in the same Postgres.
 * Readers are not staff. A reader session is a Better Auth cookie that Payload never
 * reads, so it cannot open /admin or call Payload's write APIs (tests/int/reader-auth).
 *
 * Google sign-in turns on when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
 * Email verification links go to the server log until an email provider is chosen
 * (eng review OV-12).
 */
import { betterAuth } from 'better-auth'
import { nextCookies } from 'better-auth/next-js'
import { Pool } from 'pg'

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
    : undefined

const globalPool = globalThis as unknown as { lexbriefAuthPool?: Pool }
export const pool = (globalPool.lexbriefAuthPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }))

// Sign-in requests must come from these origins. Local dev and test servers run on several ports.
const trustedOrigins = [
  process.env.NEXT_PUBLIC_SERVER_URL,
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000', 'http://localhost:3001', `http://localhost:${process.env.E2E_PORT ?? 3100}`]),
].filter((o): o is string => Boolean(o))

export const auth = betterAuth({
  trustedOrigins,
  appName: 'LexBrief',
  baseURL: process.env.NEXT_PUBLIC_SERVER_URL,
  secret: process.env.BETTER_AUTH_SECRET || process.env.PAYLOAD_SECRET,
  basePath: '/api/reader-auth',
  database: pool,
  user: { modelName: 'reader' },
  session: { modelName: 'reader_session', expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  account: { modelName: 'reader_account' },
  verification: { modelName: 'reader_verification' },
  emailAndPassword: { enabled: true, minPasswordLength: 10, autoSignIn: true },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      // No email provider yet: the link goes to the server log only, never to the page.
      console.info(`[reader-auth] verification link for reader ${user.id}: ${url}`)
    },
  },
  socialProviders: google,
  advanced: { cookiePrefix: 'lexbrief' },
  plugins: [nextCookies()],
})

export const googleEnabled = Boolean(google)
