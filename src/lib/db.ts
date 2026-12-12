import { Pool } from 'pg'

/**
 * A small pg pool for the app-owned tables (reader accounts, library, events) that
 * Payload does not model. One per process, kept across dev hot reloads.
 */
const g = globalThis as unknown as { lexbriefPool?: Pool }
export const pool = (g.lexbriefPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }))
