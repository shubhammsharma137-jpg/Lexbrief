import type { Payload } from 'payload'

import { draftBrief, DraftRefused, type DraftResult } from './draft'

type DraftingState = { status: 'queued' | 'running' | 'done' | 'failed'; requestedAt?: string; message?: string | null }

export async function setDraftingState(payload: Payload, judgmentId: number, state: DraftingState) {
  await payload.update({
    collection: 'judgments',
    id: judgmentId,
    data: { drafting: state },
    overrideAccess: true,
    context: { skipAudio: true },
  })
}

export function doneMessage(r: DraftResult): string {
  const parts = [`Drafted with ${r.model} for ₹${r.costInr.toFixed(2)}.`]
  if (r.truncated) parts.push('The judgment was too long to read in full; the draft covers the first part.')
  if (r.droppedAnchors.length) parts.push(`Removed paragraph references that do not exist: ${r.droppedAnchors.join(', ')}.`)
  return parts.join(' ')
}

/** Runs one queued draft and records how it went on the judgment, for the admin button. */
export async function runDraftJob(payload: Payload, judgmentId: number, draft = draftBrief): Promise<string> {
  await setDraftingState(payload, judgmentId, { status: 'running' })
  try {
    const r = await draft(payload, judgmentId)
    const message = doneMessage(r)
    await setDraftingState(payload, judgmentId, { status: 'done', message })
    return message
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await setDraftingState(payload, judgmentId, { status: 'failed', message })
    // A refusal (cap, settings, reviewed brief) is an answer, not a job failure.
    if (e instanceof DraftRefused) return message
    throw e
  }
}
