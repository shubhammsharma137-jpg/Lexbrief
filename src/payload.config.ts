import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { FetchRuns } from './collections/FetchRuns'
import { Media } from './collections/Media'
import { fetchNewJudgments } from './lib/import/fetch-new'
import { generateAudio } from './lib/ai/audio'
import { sendEmail } from './lib/email'
import { reportError } from './lib/monitoring'
import { configuredSiteUrl } from './lib/site'
import { AiUsage } from './collections/AiUsage'
import { runDraftJob } from './lib/ai/draft-job'
import { AiSettings } from './globals/AiSettings'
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

const worker = process.env.APP_ROLE === 'worker'

/**
 * Reports a failed job (log line, Sentry when set) and emails ALERT_EMAIL, then rethrows
 * so Payload records the failure and retries as configured.
 */
function watched<A extends { req: { payload: unknown } }, R>(name: string, handler: (args: A) => Promise<R>) {
  return async (args: A): Promise<R> => {
    try {
      return await handler(args)
    } catch (err) {
      await reportError(err, { job: name })
      const message = err instanceof Error ? err.message : String(err)
      await sendEmail({ to: process.env.ALERT_EMAIL || null, subject: `LexBrief job failed: ${name}`, text: `The ${name} job failed:\n\n${message}\n\nPayload will retry it if retries are set. See Jobs in the admin.` }).catch(() => undefined)
      throw err
    }
  }
}

export default buildConfig({
  admin: {
    user: Staff.slug,
    meta: { titleSuffix: ' · LexBrief admin' },
    // Light only for now (dark mode is deferred, D11); colours and fonts in (payload)/custom.scss.
    theme: 'light',
    components: {
      providers: ['/components/admin/AdminFonts#AdminFonts'],
      graphics: { Logo: '/components/admin/Brand#Logo', Icon: '/components/admin/Brand#Icon' },
      beforeNavLinks: ['/components/admin/NavLinks#NavLinks'],
      views: {
        dashboard: { Component: '/components/admin/Dashboard#Dashboard' },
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
    FetchRuns,
    AiUsage,
    Courts,
    Judges,
    Subjects,
    Statutes,
    Staff,
    Media,
  ],
  globals: [AiSettings],
  editor: lexicalEditor(),
  jobs: {
    // The daily Supreme Court fetch (D1). 01:30 UTC is 07:00 in India. Only the server
    // with ENABLE_DAILY_FETCH=true runs the queue, so dev servers and tests never fetch.
    tasks: [
      {
        slug: 'fetchNewJudgments',
        schedule: [{ cron: '30 1 * * *', queue: 'daily' }],
        retries: 1,
        outputSchema: [
          { name: 'imported', type: 'number' },
          { name: 'failed', type: 'number' },
        ],
        handler: watched('fetchNewJudgments', async ({ req }) => {
          const r = await fetchNewJudgments(req.payload)
          return { output: { imported: r.imported.length, failed: r.failed.length } }
        }),
      },
      {
        // Audio for a brief that has just been verified (queued by the Briefs hook).
        slug: 'generateAudio',
        retries: 2,
        inputSchema: [{ name: 'briefId', type: 'number', required: true }],
        outputSchema: [{ name: 'summary', type: 'text' }],
        handler: watched('generateAudio', async ({ input, req }) => {
          const results = await generateAudio(req.payload, input.briefId)
          const failed = results.filter((r) => r.status === 'failed')
          if (failed.length) throw new Error(failed.map((f) => `${f.language}: ${f.error}`).join('; '))
          return { output: { summary: results.map((r) => `${r.language} ${r.status}`).join(', ') || 'speech is off' } }
        }),
      },
      {
        // A brief draft a reviewer asked for (D10). No retries: each attempt is paid for.
        slug: 'draftBrief',
        retries: 0,
        inputSchema: [{ name: 'judgmentId', type: 'number', required: true }],
        outputSchema: [{ name: 'summary', type: 'text' }],
        handler: watched('draftBrief', async ({ input, req }) => ({ output: { summary: await runDraftJob(req.payload, input.judgmentId) } })),
      },
    ],
    // Which server runs the queues. In production the worker container (APP_ROLE=worker)
    // runs all of them and the web containers none. ENABLE_DAILY_FETCH / ENABLE_MEDIA_JOBS
    // still turn single queues on for a one-server setup. Dev servers and tests set none,
    // so they never fetch or call a paid service.
    autoRun: [
      ...(worker || process.env.ENABLE_DAILY_FETCH === 'true' ? [{ cron: '0 * * * *', queue: 'daily' }] : []),
      ...(worker || process.env.ENABLE_MEDIA_JOBS === 'true' ? [{ cron: '* * * * *', queue: 'media' }] : []),
      // Drafts normally run straight after the request; this picks up any a restart interrupted.
      ...(worker ? [{ cron: '*/5 * * * *', queue: 'drafts' }] : []),
    ],
    shouldAutoRun: () => worker || process.env.ENABLE_DAILY_FETCH === 'true' || process.env.ENABLE_MEDIA_JOBS === 'true',
  },
  // Some judgment paragraphs are very long (Puttaswamy, Chandrachud J., para 134 runs
  // to ~115,000 characters of comparative law), well past the 40,000 default.
  defaultMaxTextLength: 500_000,
  secret: required('PAYLOAD_SECRET'),
  serverURL: configuredSiteUrl() || '',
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
