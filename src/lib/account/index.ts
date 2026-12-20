import { pool } from '@/lib/db'

/**
 * Everything LexBrief holds about one reader, for "Download my data" (DPDP Act 2023,
 * right to access). Sign-in secrets (password hash, OAuth tokens) are left out: they
 * are not the reader's data to read back, only to use.
 */
export type ReaderExport = {
  exportedAt: string
  account: { id: string; name: string; email: string; emailVerified: boolean; createdAt: string; signInMethods: string[] }
  savedCases: { case: string; title: string; savedAt: string }[]
  notes: { case: string; title: string; paragraph: string | null; note: string; createdAt: string; updatedAt: string }[]
  consent: { usageEvents: boolean; noticeVersion: string; decidedAt: string } | null
  usageEvents: { kind: string; case: string | null; paragraph: string | null; value: number | null; at: string }[]
}

const iso = (d: Date | string) => new Date(d).toISOString()

export async function exportReaderData(readerId: string): Promise<ReaderExport | null> {
  const r = await pool.query(`SELECT id, name, email, "emailVerified", "createdAt" FROM reader WHERE id = $1`, [readerId])
  if (r.rowCount !== 1) return null
  const [accounts, saves, notes, consent, events] = await Promise.all([
    pool.query(`SELECT DISTINCT "providerId" FROM reader_account WHERE "userId" = $1 ORDER BY 1`, [readerId]),
    pool.query(
      `SELECT j.slug, j.title, s.created_at FROM library_saves s JOIN judgments j ON j.id = s.judgment_id WHERE s.reader_id = $1 ORDER BY s.created_at`,
      [readerId],
    ),
    pool.query(
      `SELECT j.slug, j.title, n.anchor, n.body, n.created_at, n.updated_at FROM library_notes n JOIN judgments j ON j.id = n.judgment_id WHERE n.reader_id = $1 ORDER BY n.created_at`,
      [readerId],
    ),
    pool.query(`SELECT usage_events, notice_version, decided_at FROM reader_consent WHERE reader_id = $1`, [readerId]),
    pool.query(
      `SELECT e.kind, j.slug, e.anchor, e.value, e.created_at FROM reader_events e LEFT JOIN judgments j ON j.id = e.judgment_id WHERE e.reader_id = $1 ORDER BY e.created_at`,
      [readerId],
    ),
  ])
  const a = r.rows[0]
  const c = consent.rows[0]
  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: a.id,
      name: a.name,
      email: a.email,
      emailVerified: a.emailVerified,
      createdAt: iso(a.createdAt),
      signInMethods: accounts.rows.map((x) => (x.providerId === 'credential' ? 'email and password' : x.providerId)),
    },
    savedCases: saves.rows.map((x) => ({ case: x.slug, title: x.title, savedAt: iso(x.created_at) })),
    notes: notes.rows.map((x) => ({ case: x.slug, title: x.title, paragraph: x.anchor, note: x.body, createdAt: iso(x.created_at), updatedAt: iso(x.updated_at) })),
    consent: c ? { usageEvents: c.usage_events, noticeVersion: c.notice_version, decidedAt: iso(c.decided_at) } : null,
    usageEvents: events.rows.map((x) => ({ kind: x.kind, case: x.slug, paragraph: x.anchor, value: x.value, at: iso(x.created_at) })),
  }
}
