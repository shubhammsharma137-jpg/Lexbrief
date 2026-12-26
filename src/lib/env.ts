/**
 * Startup check of the settings production needs. With APP_ENV=production a missing or
 * placeholder secret stops the server before it serves anything; elsewhere the same
 * problems are only logged, so local, CI and test servers keep working.
 */
export type EnvProblem = { level: 'error' | 'warn'; message: string }

const PLACEHOLDER = /^(change-?me|secret|test|placeholder|build-only-placeholder|ci-only.*)$/i

export function checkEnv(env: Record<string, string | undefined> = process.env): EnvProblem[] {
  const out: EnvProblem[] = []
  const secret = (name: string, minLength = 32) => {
    const v = env[name]
    if (!v) out.push({ level: 'error', message: `${name} is not set` })
    else if (v.length < minLength || PLACEHOLDER.test(v)) out.push({ level: 'error', message: `${name} must be a random value of at least ${minLength} characters` })
  }
  if (!env.DATABASE_URL) out.push({ level: 'error', message: 'DATABASE_URL is not set' })
  secret('PAYLOAD_SECRET')
  secret('BETTER_AUTH_SECRET')
  secret('AI_KEYS_SECRET')
  const url = env.NEXT_PUBLIC_SERVER_URL
  if (!url) out.push({ level: 'error', message: 'NEXT_PUBLIC_SERVER_URL is not set (e.g. https://lexbrief.in)' })
  else if (!url.startsWith('https://')) out.push({ level: 'error', message: 'NEXT_PUBLIC_SERVER_URL must start with https:// in production' })
  if (env.MEDIA_STORAGE === 's3') {
    for (const k of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'MEDIA_PUBLIC_URL']) {
      if (!env[k]) out.push({ level: 'error', message: `MEDIA_STORAGE=s3 needs ${k}` })
    }
  } else {
    out.push({ level: 'warn', message: 'MEDIA_STORAGE is local: audio and uploads stay on this server only. Use s3 (Cloudflare R2) in production.' })
  }
  if (!env.RESEND_API_KEY) out.push({ level: 'warn', message: 'RESEND_API_KEY is not set: verification and password-reset emails only go to the log' })
  if (!env.EMAIL_FROM) out.push({ level: 'warn', message: 'EMAIL_FROM is not set: emails come from onboarding@resend.dev' })
  if (!env.SENTRY_DSN) out.push({ level: 'warn', message: 'SENTRY_DSN is not set: server errors are only logged' })
  return out
}

export function assertEnv(env: Record<string, string | undefined> = process.env): void {
  const problems = checkEnv(env)
  const strict = env.APP_ENV === 'production'
  for (const p of problems) console[p.level === 'error' && strict ? 'error' : 'warn'](`[env] ${p.message}`)
  const errors = problems.filter((p) => p.level === 'error')
  if (strict && errors.length) throw new Error(`Refusing to start: ${errors.length} production setting(s) missing or unsafe (see [env] lines above)`)
}
