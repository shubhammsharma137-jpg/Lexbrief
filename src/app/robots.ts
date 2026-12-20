import type { MetadataRoute } from 'next'

import { siteUrl } from '@/lib/site'

// Read per request: APP_ENV is set where the server runs, not where the image is built.
export const dynamic = 'force-dynamic'

/** Search engines may read the published pages; never the admin, APIs or anyone's account. */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl()
  // Staging and other non-production servers ask not to be indexed at all.
  if (process.env.APP_ENV !== 'production') return { rules: [{ userAgent: '*', disallow: '/' }] }
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/account', '/library', '/sign-in', '/forgot-password', '/reset-password', '/search'] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
