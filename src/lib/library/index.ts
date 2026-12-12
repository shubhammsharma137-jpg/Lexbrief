/**
 * The reader library: saved cases and notes. Every function takes the reader id and
 * puts it in the WHERE clause, so a row is only ever read or changed by its owner
 * (eng review OV-11; tests/int/library.int.spec.ts). Only published judgments can be
 * saved or noted, and the library lists only published ones (R1).
 */
import { pool } from '@/lib/auth/server'

export type SavedCase = { judgmentId: number; slug: string; title: string; decisionDate: string; savedAt: Date; notes: number }
export type Note = { id: number; judgmentId: number; anchor: string | null; body: string; updatedAt: Date }

const ANCHOR = /^o\d{1,2}-p\d{1,4}$/

async function isPublished(judgmentId: number): Promise<boolean> {
  const r = await pool.query(`SELECT 1 FROM judgments WHERE id = $1 AND visibility = 'published'`, [judgmentId])
  return r.rowCount === 1
}

export async function saveCase(readerId: string, judgmentId: number): Promise<boolean> {
  if (!(await isPublished(judgmentId))) return false
  await pool.query(`INSERT INTO library_saves (reader_id, judgment_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [readerId, judgmentId])
  return true
}

export async function unsaveCase(readerId: string, judgmentId: number): Promise<void> {
  await pool.query(`DELETE FROM library_saves WHERE reader_id = $1 AND judgment_id = $2`, [readerId, judgmentId])
}

export async function isSaved(readerId: string, judgmentId: number): Promise<boolean> {
  const r = await pool.query(`SELECT 1 FROM library_saves WHERE reader_id = $1 AND judgment_id = $2`, [readerId, judgmentId])
  return r.rowCount === 1
}

export async function listSaved(readerId: string): Promise<SavedCase[]> {
  const r = await pool.query(
    `SELECT j.id, j.slug, j.title, j.decision_date, s.created_at,
            (SELECT count(*) FROM library_notes n WHERE n.reader_id = s.reader_id AND n.judgment_id = j.id) AS notes
       FROM library_saves s JOIN judgments j ON j.id = s.judgment_id
      WHERE s.reader_id = $1 AND j.visibility = 'published'
      ORDER BY s.created_at DESC`,
    [readerId],
  )
  return r.rows.map((x) => ({ judgmentId: x.id, slug: x.slug, title: x.title, decisionDate: String(x.decision_date), savedAt: x.created_at, notes: Number(x.notes) }))
}

export async function addNote(readerId: string, judgmentId: number, body: string, anchor?: string | null): Promise<Note | null> {
  const text = body.trim().slice(0, 5000)
  if (!text || !(await isPublished(judgmentId))) return null
  const a = anchor && ANCHOR.test(anchor) ? anchor : null
  const r = await pool.query(
    `INSERT INTO library_notes (reader_id, judgment_id, anchor, body) VALUES ($1, $2, $3, $4)
     RETURNING id, judgment_id, anchor, body, updated_at`,
    [readerId, judgmentId, a, text],
  )
  return toNote(r.rows[0])
}

export async function listNotes(readerId: string, judgmentId: number): Promise<Note[]> {
  const r = await pool.query(
    `SELECT id, judgment_id, anchor, body, updated_at FROM library_notes
      WHERE reader_id = $1 AND judgment_id = $2 ORDER BY created_at`,
    [readerId, judgmentId],
  )
  return r.rows.map(toNote)
}

export async function deleteNote(readerId: string, noteId: number): Promise<boolean> {
  const r = await pool.query(`DELETE FROM library_notes WHERE id = $1 AND reader_id = $2`, [noteId, readerId])
  return r.rowCount === 1
}

function toNote(x: { id: number; judgment_id: number; anchor: string | null; body: string; updated_at: Date }): Note {
  return { id: x.id, judgmentId: x.judgment_id, anchor: x.anchor, body: x.body, updatedAt: x.updated_at }
}
