import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-postgres'

export const dynamic = 'force-dynamic'

/**
 * Liveness + database check for the load balancer and the deploy smoke test.
 * Reports whether pgvector is installed, since search depends on it.
 */
export async function GET() {
  try {
    const payload = await getPayload({ config: configPromise })
    const db = payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: { extname: string }[] }> } }
    const result = await db.drizzle.execute(
      sql`select extname from pg_extension where extname = 'vector'`,
    )
    const pgvector = result.rows.length > 0
    return Response.json({ ok: pgvector, database: 'up', pgvector }, { status: pgvector ? 200 : 503 })
  } catch {
    return Response.json({ ok: false, database: 'down' }, { status: 503 })
  }
}
