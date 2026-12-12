'use server'

import { revalidatePath } from 'next/cache'

import { getReader } from '@/lib/auth/session'
import { setConsent } from '@/lib/events'
import { addNote, deleteNote, saveCase, unsaveCase } from '@/lib/library'

export type ActionResult = { ok: true } | { ok: false; error: 'signed_out' | 'not_found' | 'empty' }

export async function toggleSave(judgmentId: number, save: boolean): Promise<ActionResult> {
  const reader = await getReader()
  if (!reader) return { ok: false, error: 'signed_out' }
  if (save) {
    if (!(await saveCase(reader.id, judgmentId))) return { ok: false, error: 'not_found' }
  } else await unsaveCase(reader.id, judgmentId)
  revalidatePath('/library')
  return { ok: true }
}

export async function createNote(judgmentId: number, body: string, anchor: string | null): Promise<ActionResult> {
  const reader = await getReader()
  if (!reader) return { ok: false, error: 'signed_out' }
  if (!body.trim()) return { ok: false, error: 'empty' }
  const note = await addNote(reader.id, judgmentId, body, anchor)
  return note ? { ok: true } : { ok: false, error: 'not_found' }
}

export async function removeNote(noteId: number): Promise<ActionResult> {
  const reader = await getReader()
  if (!reader) return { ok: false, error: 'signed_out' }
  return (await deleteNote(reader.id, noteId)) ? { ok: true } : { ok: false, error: 'not_found' }
}

export async function setUsageConsent(usageEvents: boolean): Promise<ActionResult> {
  const reader = await getReader()
  if (!reader) return { ok: false, error: 'signed_out' }
  await setConsent(reader.id, usageEvents)
  revalidatePath('/', 'layout')
  return { ok: true }
}
