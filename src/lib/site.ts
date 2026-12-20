/**
 * The site's public address, e.g. https://lexbrief.in, read when the server runs.
 * Written as `process.env.NEXT_PUBLIC_SERVER_URL`, Next.js would fix the value when the
 * image is built, and one image serves staging and production. The indirect read keeps
 * it a runtime setting.
 */
const KEY = 'NEXT_PUBLIC_SERVER_URL'

export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  return (env[KEY] || 'http://localhost:3000').replace(/\/+$/, '')
}

/** The configured address only, without the local fallback (undefined when unset). */
export function configuredSiteUrl(env: Record<string, string | undefined> = process.env): string | undefined {
  return env[KEY] || undefined
}
