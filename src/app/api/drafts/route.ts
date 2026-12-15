import config from '@payload-config'
import { after, NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { getAiConfig } from '@/lib/ai/config'
import { checkCap, DraftRefused, draftableBrief, estimateInr, judgmentText, loadJudgment, SYSTEM } from '@/lib/ai/draft'
import { setDraftingState } from '@/lib/ai/draft-job'

/**
 * POST /api/drafts { judgmentId }: a reviewer asks for an AI draft of a judgment's
 * brief (D10). Staff only. Checks what can be checked at once (settings, the brief's
 * status, the daily cap), queues the job and starts it after the response, so the
 * reviewer gets an answer straight away and the admin button shows progress.
 */
export async function POST(req: Request) {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: req.headers })
  if (!user || user.collection !== 'staff') return NextResponse.json({ error: 'Staff only.' }, { status: 401 })

  const body = (await req.json().catch(() => null)) as { judgmentId?: unknown } | null
  const judgmentId = Number(body?.judgmentId)
  if (!Number.isInteger(judgmentId) || judgmentId < 1) return NextResponse.json({ error: 'judgmentId is required.' }, { status: 400 })

  try {
    const cfg = (await getAiConfig(payload)).drafting
    if (!cfg.enabled) throw new DraftRefused('Drafting is turned off in Settings → AI services.')
    if (!cfg.apiKey) throw new DraftRefused('Add the Anthropic API key in Settings → AI services.')

    const judgment = await payload.findByID({ collection: 'judgments', id: judgmentId, depth: 0, overrideAccess: true }).catch(() => null)
    if (!judgment) return NextResponse.json({ error: 'No such judgment.' }, { status: 404 })
    const state = judgment.drafting?.status
    if (state === 'queued' || state === 'running') throw new DraftRefused('A draft of this judgment is already on its way.')

    await draftableBrief(payload, judgmentId)
    const { opinions, paragraphs } = await loadJudgment(payload, judgmentId)
    const { text } = judgmentText(judgment, opinions, paragraphs)
    await checkCap(payload, cfg, estimateInr(cfg.model, text.length + SYSTEM.length, cfg.usdToInr), new Date())
  } catch (e) {
    if (e instanceof DraftRefused) return NextResponse.json({ error: e.message }, { status: 409 })
    throw e
  }

  await setDraftingState(payload, judgmentId, { status: 'queued', requestedAt: new Date().toISOString(), message: null })
  await payload.jobs.queue({ task: 'draftBrief', queue: 'drafts', input: { judgmentId } })
  after(() => payload.jobs.run({ queue: 'drafts', limit: 1 }))
  return NextResponse.json({ status: 'queued' }, { status: 202 })
}
