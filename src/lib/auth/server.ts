/**
 * Reader sign-in (eng review D7): Better Auth with its own tables in the same Postgres.
 * Readers are not staff. A reader session is a Better Auth cookie that Payload never
 * reads, so it cannot open /admin or call Payload's write APIs (tests/int/reader-auth).
 *
 * Google sign-in turns on when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
 * Verification and password-reset emails go through Resend (RESEND_API_KEY); without a
 * key they go to the server log only, never to the page (eng review OV-12).
 *
 * Readers can delete their account (DPDP): every reader table cascades from "reader",
 * so saves, notes, consent and usage events go with it.
 */
import { betterAuth } from 'better-auth'
import { nextCookies } from 'better-auth/next-js'

import { pool } from '@/lib/db'
import { sendEmail } from '@/lib/email'
import { configuredSiteUrl } from '@/lib/site'

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
    : undefined

export { pool }

// Sign-in requests must come from these origins. Local dev and test servers run on several ports.
const trustedOrigins = [
  configuredSiteUrl(),
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000', 'http://localhost:3001', `http://localhost:${process.env.E2E_PORT ?? 3100}`]),
].filter((o): o is string => Boolean(o))

export const auth = betterAuth({
  trustedOrigins,
  appName: 'LexBrief',
  baseURL: configuredSiteUrl(),
  secret: process.env.BETTER_AUTH_SECRET || process.env.PAYLOAD_SECRET,
  basePath: '/api/reader-auth',
  database: pool,
  session: { modelName: 'reader_session', expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  account: { modelName: 'reader_account' },
  verification: { modelName: 'reader_verification' },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    autoSignIn: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    // A reset signs the reader out everywhere, in case the old password was known to someone else.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Reset your LexBrief password',
        text: `Hello ${user.name},\n\nSomeone asked to reset the password for your LexBrief account. If it was you, open this link within an hour:\n\n${url}\n\nIf it wasn't, ignore this email; your password stays the same.\n\nLexBrief`,
      })
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Confirm your email for LexBrief',
        text: `Hello ${user.name},\n\nConfirm the email address for your LexBrief account:\n\n${url}\n\nIf you didn't create an account, ignore this email.\n\nLexBrief`,
      })
    },
  },
  user: { modelName: 'reader', deleteUser: { enabled: true } },
  socialProviders: google,
  advanced: {
    cookiePrefix: 'lexbrief',
    // Behind Cloudflare the reader's address is in cf-connecting-ip; the proxy sets x-forwarded-for.
    ipAddress: { ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'] },
  },
  // Slows down password guessing and reset-email floods. On in production only (Better Auth's default);
  // kept per server process, which is enough for one or two app servers.
  rateLimit: {
    window: 60,
    max: 60,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 3600, max: 10 },
      '/request-password-reset': { window: 3600, max: 5 },
      '/reset-password': { window: 600, max: 10 },
      '/delete-user': { window: 3600, max: 5 },
    },
  },
  plugins: [nextCookies()],
})

export const googleEnabled = Boolean(google)
