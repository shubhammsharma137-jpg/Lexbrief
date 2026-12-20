import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

// Where audio and uploads are served from when they live in a bucket (MEDIA_PUBLIC_URL).
const mediaOrigin = (() => {
  try {
    return process.env.MEDIA_PUBLIC_URL ? new URL(process.env.MEDIA_PUBLIC_URL).origin : ''
  } catch {
    return ''
  }
})()

/**
 * Content-Security-Policy for the reader site. Scripts and styles allow inline because
 * Next.js inlines its boot script; everything else is same-origin, plus the media bucket.
 * Only in production: the dev server needs eval for fast refresh.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${mediaOrigin}`.trim(),
  `media-src 'self' blob: ${mediaOrigin}`.trim(),
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "object-src 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    if (process.env.NODE_ENV !== 'production') return []
    return [
      { source: '/:path*', headers: securityHeaders },
      // The Payload admin builds its own pages and editors; it gets the headers above but not this CSP.
      { source: '/((?!admin|api).*)', headers: [{ key: 'Content-Security-Policy', value: csp }] },
    ]
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
  },
  output: 'standalone',
  // Study tracks became Playlists; keep old links and bookmarks working.
  async redirects() {
    return [{ source: '/tracks/:slug', destination: '/playlists/:slug', permanent: true }]
  },
  // Standalone tracing copies sharp's .node file but not the libvips shared
  // libraries beside it, so image handling fails at runtime. Include them.
  outputFileTracingIncludes: {
    '/**': ['./node_modules/@img/**/*'],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
