import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Media } from './collections/Media'
import { Staff } from './collections/Staff'
import { AudioBriefs, Briefs, ErrorReports } from './collections/content/Briefs'
import { Judgments, Opinions, Paragraphs } from './collections/content/Judgments'
import { Courts, Judges, Statutes, Subjects, Tracks } from './collections/content/reference'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const required = (name: string): string => {
  const value = process.env[name]
  if (!value && process.env.NODE_ENV === 'production') {
    throw new Error(`${name} must be set in production`)
  }
  return value ?? ''
}

export default buildConfig({
  admin: {
    user: Staff.slug,
    meta: { titleSuffix: ' · LexBrief admin' },
    components: {
      afterNavLinks: ['/components/admin/NavLinks#NavLinks'],
      views: {
        reviewQueue: { Component: '/components/admin/ReviewQueue#ReviewQueue', path: '/review-queue' },
        usageReport: { Component: '/components/admin/UsageReport#UsageReport', path: '/usage-report' },
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [
    Judgments,
    Opinions,
    Paragraphs,
    Briefs,
    AudioBriefs,
    Tracks,
    ErrorReports,
    Courts,
    Judges,
    Subjects,
    Statutes,
    Staff,
    Media,
  ],
  editor: lexicalEditor(),
  // Some judgment paragraphs are very long (Puttaswamy, Chandrachud J., para 134 runs
  // to ~115,000 characters of comparative law), well past the 40,000 default.
  defaultMaxTextLength: 500_000,
  secret: required('PAYLOAD_SECRET'),
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: required('DATABASE_URL'),
    },
    // Schema changes only ever go through committed migrations, never dev push,
    // so the database the tests see is the database production gets.
    push: false,
    migrationDir: path.resolve(dirname, 'migrations'),
    prodMigrations: migrations,
  }),
  sharp,
  telemetry: false,
  plugins: [],
})
