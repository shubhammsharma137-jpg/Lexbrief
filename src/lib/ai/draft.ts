import Anthropic from '@anthropic-ai/sdk'
import type { BetaMessageStreamParams } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { Payload } from 'payload'

import { sendEmail } from '../email'
import { getAiConfig, type DraftingConfig, type DraftModel } from './config'

/**
 * Drafting a brief and its two-minute audio script with Claude, only when a reviewer
 * asks (D10). The draft is saved as "AI draft"; a reviewer edits and verifies it.
 *
 * Spend (D5): every call is logged in ai-usage with its tokens and cost. A daily cap
 * in rupees (India time) stops new drafts; the first refusal of the day emails the
 * admin. A draft that would take today's spend past the cap is refused up front,
 * using an estimate from the judgment's length.
 */

/** US dollars per million tokens (platform.claude.com pricing, December 2026). */
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.2 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
}

/** Room for the brief, the script and the model's thinking. Streamed, so no timeout. */
const MAX_TOKENS = 32_000
/** About 750,000 tokens of judgment: well inside the 1M context. Longer texts are cut, and the draft says so. */
const MAX_TEXT_CHARS = 2_600_000
/** Allowance for output when estimating a draft's cost before it runs. */
const EST_OUTPUT_TOKENS = 12_000

export class DraftRefused extends Error {
  name = 'DraftRefused'
}

export type Usage = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null }

export function costUsd(model: string, u: Usage, fallbackModel: string = model): number {
  const p = PRICES[model] ?? PRICES[fallbackModel] ?? PRICES['claude-sonnet-5-5']
  const read = u.cache_read_input_tokens ?? 0
  const write = u.cache_creation_input_tokens ?? 0
  return (u.input_tokens * p.input + write * p.input * 1.25 + read * p.cacheRead + u.output_tokens * p.output) / 1_000_000
}

/** The calendar day in India, YYYY-MM-DD: the cap resets at midnight IST. */
export const indiaDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d)

const round2 = (n: number) => Math.round(n * 100) / 100

// ---------------------------------------------------------------- output shape

export type BriefDraft = {
  summary: string
  facts: string
  issues: string[]
  holding: string
  ratio: { text: string; anchors: string[] }[]
  obiter: { text: string; anchors: string[] }[]
  audioScript: string
}

const point = {
  type: 'object',
  additionalProperties: false,
  required: ['text', 'anchors'],
  properties: { text: { type: 'string' }, anchors: { type: 'array', items: { type: 'string' } } },
}

export const BRIEF_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'facts', 'issues', 'holding', 'ratio', 'obiter', 'audioScript'],
  properties: {
    summary: { type: 'string' },
    facts: { type: 'string' },
    issues: { type: 'array', items: { type: 'string' } },
    holding: { type: 'string' },
    ratio: { type: 'array', items: point },
    obiter: { type: 'array', items: point },
    audioScript: { type: 'string' },
  },
} as const

const str = (v: unknown): v is string => typeof v === 'string'

export function parseDraft(text: string): BriefDraft {
  let v: Record<string, unknown>
  try {
    v = JSON.parse(text)
  } catch {
    throw new Error('the model did not return valid JSON')
  }
  const points = (x: unknown) =>
    Array.isArray(x) && x.every((p) => p && str(p.text) && Array.isArray(p.anchors) && p.anchors.every(str))
  const ok =
    str(v.summary) && str(v.facts) && Array.isArray(v.issues) && v.issues.every(str) && str(v.holding) && points(v.ratio) && points(v.obiter) && str(v.audioScript)
  if (!ok || !(v.summary as string).trim() || !(v.audioScript as string).trim()) throw new Error('the draft is missing parts of the brief')
  return v as unknown as BriefDraft
}

// ---------------------------------------------------------------- prompt

export const SYSTEM = `You draft study briefs of Supreme Court of India judgments for LexBrief, a study aid for Indian law students. A practising lawyer reviews every brief before students rely on it, so accuracy matters more than polish, and anything you cannot support from the text should be left out.

Write in plain Indian legal English, in the third person, past tense for what the Court did. Use the Court's own terms (petitioner, respondent, appellant, writ petition, Article 21). Name judges as "Chandrachud J." or "Khehar CJI". Do not use markdown, headings or bullet characters inside the text fields.

The judgment is given paragraph by paragraph. Each paragraph starts with its anchor in square brackets, such as [o1-p168]: o1 is the first opinion, p168 its paragraph 168. When a ratio or obiter point rests on particular paragraphs, list their anchors exactly as written, without brackets, most important first. Use only anchors that appear in the text. Never invent one.

The parts of the brief:
- summary: two or three sentences, at most 60 words: what was decided and why it matters.
- facts: the facts the Court relied on, at most 150 words. No procedural history beyond what explains the question.
- issues: each question the Court answered, one sentence each, phrased as a question.
- holding: what the Court held on each issue, at most 120 words. Where opinions differ, say which view is the majority.
- ratio: two to five points, each the rule the case stands for, with the anchors that state it.
- obiter: up to four observations not needed for the decision but useful to students, with anchors. Use an empty list if there are none worth noting.
- audioScript: a script read aloud in about two minutes, 270 to 320 words. Spoken style for someone listening on a commute: short sentences, no anchors, no brackets, no case citations in report form. Say "Article twenty-one" style numbers as words only where a listener would hear them that way; otherwise write them normally. Open with the case name and year, end with the one thing to remember.

If the case involves a sexual offence or a child in conflict with the law, never name the victim or the child, even if the text does: say "the prosecutrix", "the victim" or "the child".

If the text is cut short, draft from what is there and say in the summary that the brief covers only part of the judgment.`

type Para = { anchor: string; opinionIndex: number; number: number; text: string }

export function judgmentText(
  j: { title: string; decisionDate?: string | null; citations?: { text: string }[] | null; sensitive?: boolean | null },
  opinions: { index: number; label: string; kind: string }[],
  paragraphs: Para[],
): { text: string; truncated: boolean; anchors: Set<string> } {
  const head = [
    `Case: ${j.title}`,
    j.citations?.length ? `Citations: ${j.citations.map((c) => c.text).join('; ')}` : null,
    j.decisionDate ? `Decided: ${j.decisionDate.slice(0, 10)}` : null,
    j.sensitive ? 'Sensitive case: names of victims or children must not appear in the brief.' : null,
    `Opinions: ${opinions.map((o) => `${o.index}. ${o.label} (${o.kind.replace('_', ' ')})`).join('; ')}`,
  ]
    .filter(Boolean)
    .join('\n')

  const anchors = new Set<string>()
  const parts: string[] = [head]
  let size = head.length
  let truncated = false
  let current = 0
  for (const p of paragraphs) {
    if (p.opinionIndex !== current) {
      current = p.opinionIndex
      const o = opinions.find((x) => x.index === current)
      parts.push(`\n=== Opinion ${current}${o ? `: ${o.label}` : ''} ===`)
    }
    const line = `[${p.anchor}] ${p.text}`
    if (size + line.length > MAX_TEXT_CHARS) {
      truncated = true
      parts.push('[The text is cut here: the judgment is longer than one draft can read.]')
      break
    }
    parts.push(line)
    anchors.add(p.anchor)
    size += line.length + 1
  }
  return { text: parts.join('\n'), truncated, anchors }
}

// ---------------------------------------------------------------- spend

async function spentToday(payload: Payload, day: string): Promise<number> {
  const rows = await payload.find({ collection: 'ai-usage', where: { and: [{ day: { equals: day } }, { kind: { equals: 'draft' } }] }, pagination: false, depth: 0, overrideAccess: true })
  return rows.docs.reduce((n, r) => n + (r.costInr ?? 0), 0)
}

/** Refuses when today's spend, plus this draft's estimate, would pass the cap. Emails the admin once a day. */
export async function checkCap(payload: Payload, cfg: DraftingConfig, estimateInr: number, now: Date, send = sendEmail): Promise<void> {
  const day = indiaDay(now)
  const spent = await spentToday(payload, day)
  if (cfg.dailyCapInr > 0 && spent + estimateInr <= cfg.dailyCapInr) return

  const alerted = await payload.count({ collection: 'ai-usage', where: { and: [{ day: { equals: day } }, { kind: { equals: 'capAlert' } }] }, overrideAccess: true })
  if (alerted.totalDocs === 0) {
    await payload.create({ collection: 'ai-usage', data: { label: `Cap reached ${day}`, kind: 'capAlert', day }, overrideAccess: true })
    await send({
      to: cfg.alertEmail,
      subject: `LexBrief: drafting paused for today (₹${round2(spent)} of ₹${cfg.dailyCapInr})`,
      text: `Today's AI drafting has reached its cap: ₹${round2(spent)} spent of ₹${cfg.dailyCapInr}. A draft estimated at ₹${round2(estimateInr)} was refused. Drafting resumes after midnight India time, or raise the cap in Settings → AI services.`,
    })
  }
  throw new DraftRefused(
    cfg.dailyCapInr <= 0
      ? 'The daily drafting cap is ₹0. Raise it in Settings → AI services.'
      : `Today's drafting cap is reached (₹${round2(spent)} of ₹${cfg.dailyCapInr}; this draft would cost about ₹${round2(estimateInr)}). Try after midnight India time or raise the cap.`,
  )
}

export function estimateInr(model: DraftModel, chars: number, usdToInr: number): number {
  return costUsd(model, { input_tokens: Math.ceil(chars / 3.5), output_tokens: EST_OUTPUT_TOKENS }) * usdToInr
}

// ---------------------------------------------------------------- draft

/** The part of the SDK client this module uses, so tests can pass a stand-in. */
export type DraftClient = { beta: { messages: { stream: (params: never) => { finalMessage: () => Promise<DraftMessage> } } } }
export type DraftMessage = {
  model: string
  stop_reason: string | null
  content: { type: string; text?: string }[]
  usage: Usage
}

/** Statuses a reviewer has not started on: drafting may replace these. */
const REPLACEABLE = new Set(['ingested', 'ai_draft', 'flagged'])

export async function draftableBrief(payload: Payload, judgmentId: number) {
  const found = await payload.find({ collection: 'briefs', where: { judgment: { equals: judgmentId } }, limit: 1, depth: 0, overrideAccess: true })
  const brief = found.docs[0] ?? null
  if (brief && !REPLACEABLE.has(brief.status)) {
    throw new DraftRefused(
      `The brief is ${brief.status === 'verified' ? 'verified' : 'in review'}, so a new draft would overwrite a reviewer's work. Set its status to Flagged first if it really needs redrafting.`,
    )
  }
  return brief
}

export async function loadJudgment(payload: Payload, judgmentId: number) {
  const sys = { overrideAccess: true, depth: 0 } as const
  const judgment = await payload.findByID({ collection: 'judgments', id: judgmentId, ...sys })
  const [opinions, paragraphs] = await Promise.all([
    payload.find({ collection: 'opinions', where: { judgment: { equals: judgmentId } }, sort: 'index', pagination: false, ...sys }),
    payload.find({ collection: 'paragraphs', where: { judgment: { equals: judgmentId } }, sort: ['opinionIndex', 'number'], pagination: false, ...sys }),
  ])
  if (paragraphs.docs.length === 0) throw new DraftRefused('This judgment has no paragraphs to draft from.')
  return { judgment, opinions: opinions.docs, paragraphs: paragraphs.docs as Para[] }
}

export type DraftResult = { briefId: number; model: string; costInr: number; droppedAnchors: string[]; truncated: boolean }

export async function draftBrief(
  payload: Payload,
  judgmentId: number,
  deps: { config?: DraftingConfig; client?: DraftClient; now?: () => Date; send?: typeof sendEmail } = {},
): Promise<DraftResult> {
  const cfg = deps.config ?? (await getAiConfig(payload)).drafting
  if (!cfg.enabled) throw new DraftRefused('Drafting is turned off in Settings → AI services.')
  if (!cfg.apiKey && !deps.client) throw new DraftRefused('Add the Anthropic API key in Settings → AI services.')
  const now = deps.now ?? (() => new Date())

  const existing = await draftableBrief(payload, judgmentId)
  const { judgment, opinions, paragraphs } = await loadJudgment(payload, judgmentId)
  const { text, truncated, anchors } = judgmentText(judgment, opinions, paragraphs)
  await checkCap(payload, cfg, estimateInr(cfg.model, text.length + SYSTEM.length, cfg.usdToInr), now(), deps.send)

  const client: DraftClient = deps.client ?? (new Anthropic({ apiKey: cfg.apiKey ?? undefined }) as unknown as DraftClient)
  const params: BetaMessageStreamParams = {
    model: cfg.model,
    max_tokens: MAX_TOKENS,
    system: SYSTEM,
    messages: [{ role: 'user', content: `${text}\n\nDraft the brief for this judgment.` }],
    output_config: { format: { type: 'json_schema', schema: BRIEF_SCHEMA as unknown as Record<string, unknown> } },
    // On a policy decline, Sonnet and Opus hand the request to a fallback model in
    // the same call. Haiku 5.5 has no server-side fallback.
    ...(cfg.model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
  }

  let message: DraftMessage
  try {
    message = await client.beta.messages.stream(params as never).finalMessage()
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new DraftRefused('The Anthropic API key was not accepted. Check it in Settings → AI services.')
    if (e instanceof Anthropic.RateLimitError) throw new Error('Anthropic rate limit reached; try again in a minute.')
    if (e instanceof Anthropic.APIError) throw new Error(`Anthropic API error ${e.status ?? ''}: ${e.message}`)
    throw e
  }

  // The call is paid for whatever happens next, so log it first.
  const usd = costUsd(message.model, message.usage, cfg.model)
  const costInr = round2(usd * cfg.usdToInr)
  await payload.create({
    collection: 'ai-usage',
    data: {
      label: `Draft: ${judgment.title}`,
      kind: 'draft',
      day: indiaDay(now()),
      judgment: judgmentId,
      model: message.model,
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
      costUsd: Math.round(usd * 10_000) / 10_000,
      costInr,
    },
    overrideAccess: true,
  })

  if (message.stop_reason === 'refusal') throw new Error('The model declined to draft this judgment. Draft it by hand.')
  if (message.stop_reason === 'max_tokens') throw new Error('The draft ran past its length limit and was not saved. Try again.')
  const draft = parseDraft(message.content.filter((b) => b.type === 'text').map((b) => b.text ?? '').join(''))

  const dropped: string[] = []
  const keep = (list: string[]) =>
    list
      .map((a) => a.trim().replace(/^\[|\]$/g, ''))
      .filter((a) => {
        if (anchors.has(a)) return true
        dropped.push(a)
        return false
      })
      .join(', ')

  const data = {
    judgment: judgmentId,
    status: 'ai_draft' as const,
    summary: draft.summary.trim(),
    facts: draft.facts.trim(),
    issues: draft.issues.filter((t) => t.trim()).map((t) => ({ text: t.trim() })),
    holding: draft.holding.trim(),
    ratio: draft.ratio.filter((p) => p.text.trim()).map((p) => ({ text: p.text.trim(), anchors: keep(p.anchors) })),
    obiter: draft.obiter.filter((p) => p.text.trim()).map((p) => ({ text: p.text.trim(), anchors: keep(p.anchors) })),
    audioScript: draft.audioScript.trim(),
    draftModel: message.model,
  }
  const ctx = { context: { skipAudio: true }, overrideAccess: true } as const
  const brief = existing
    ? await payload.update({ collection: 'briefs', id: existing.id, data, ...ctx })
    : await payload.create({ collection: 'briefs', data, ...ctx })

  return { briefId: brief.id, model: message.model, costInr, droppedAnchors: dropped, truncated }
}
