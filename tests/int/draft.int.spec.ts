import { getPayload, type Payload, type Where } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import config from '@/payload.config'
import type { DraftingConfig } from '@/lib/ai/config'
import {
  BRIEF_SCHEMA,
  costUsd,
  DraftRefused,
  draftBrief,
  indiaDay,
  judgmentText,
  parseDraft,
  type DraftClient,
  type DraftMessage,
} from '@/lib/ai/draft'
import { runDraftJob } from '@/lib/ai/draft-job'

/**
 * Brief drafting on request (D10) with a daily spend cap (D5). The Anthropic client is
 * a stand-in, so nothing here is paid for or needs a key.
 */
let payload: Payload
const tag = `draft${Date.now()}`
const sys = { overrideAccess: true } as const
const ids = { court: 0, judgment: 0, other: 0 }
const day1 = new Date('2099-03-10T06:00:00Z') // 11:30 IST
const day2 = new Date('2099-03-10T19:00:00Z') // 00:30 IST the next day

const cfg = (over: Partial<DraftingConfig> = {}): DraftingConfig => ({
  enabled: true,
  model: 'claude-sonnet-5-5',
  apiKey: 'test-key',
  dailyCapInr: 100,
  usdToInr: 86,
  alertEmail: 'editor@example.org',
  ...over,
})

const goodDraft = {
  summary: 'The Court held that privacy is a fundamental right.',
  facts: 'Aadhaar was challenged.',
  issues: ['Is privacy a fundamental right?'],
  holding: 'Yes, under Article 21 and Part III.',
  ratio: [{ text: 'Privacy is intrinsic to life and liberty.', anchors: ['o1-p2', '[o1-p1]', 'o9-p99'] }],
  obiter: [],
  audioScript: 'In 2017 nine judges of the Supreme Court decided Puttaswamy. Remember: privacy is a fundamental right.',
}

function fakeClient(reply: Partial<DraftMessage> & { json?: unknown } = {}) {
  const sent: Record<string, unknown>[] = []
  const client: DraftClient = {
    beta: {
      messages: {
        stream: ((params: Record<string, unknown>) => {
          sent.push(params)
          return {
            finalMessage: async () => ({
              model: reply.model ?? 'claude-sonnet-5-5',
              stop_reason: reply.stop_reason ?? 'end_turn',
              content: reply.content ?? [{ type: 'text', text: JSON.stringify(reply.json ?? goodDraft) }],
              usage: reply.usage ?? { input_tokens: 200_000, output_tokens: 6_000, cache_read_input_tokens: 0 },
            }),
          }
        }) as never,
      },
    },
  }
  return { client, sent }
}

function mailbox() {
  const mails: { to: string | null; subject: string }[] = []
  return { mails, send: async (m: { to: string | null; subject: string; text: string }) => (mails.push(m), 'logged' as const) }
}

const usage = (where: Where) => payload.find({ collection: 'ai-usage', where, pagination: false, depth: 0, ...sys })

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  ids.court = (await payload.create({ collection: 'courts', data: { name: `Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })).id
  const make = async (slug: string) => {
    const j = await payload.create({
      collection: 'judgments',
      data: { title: `Case ${slug}`, slug, court: ids.court, decisionDate: '2017-08-24', visibility: 'hidden', citations: [{ text: '(2017) 10 SCC 1', reporter: 'SCC' }] },
      ...sys,
    })
    await payload.create({ collection: 'opinions', data: { judgment: j.id, index: 1, kind: 'majority', label: 'Chandrachud J.' }, ...sys })
    for (const n of [1, 2]) {
      await payload.create({ collection: 'paragraphs', data: { judgment: j.id, opinionIndex: 1, number: n, anchor: `o1-p${n}`, text: `Paragraph ${n} on privacy.` }, ...sys })
    }
    return j.id
  }
  ids.judgment = await make(`j-${tag}`)
  ids.other = await make(`k-${tag}`)
})

beforeEach(async () => {
  await payload.delete({ collection: 'ai-usage', where: { day: { in: [indiaDay(day1), indiaDay(day2)] } }, ...sys })
})

afterAll(async () => {
  await payload.delete({ collection: 'ai-usage', where: { day: { in: [indiaDay(day1), indiaDay(day2)] } }, ...sys })
  for (const j of [ids.judgment, ids.other]) {
    await payload.delete({ collection: 'briefs', where: { judgment: { equals: j } }, ...sys })
    await payload.delete({ collection: 'paragraphs', where: { judgment: { equals: j } }, ...sys })
    await payload.delete({ collection: 'opinions', where: { judgment: { equals: j } }, ...sys })
    await payload.delete({ collection: 'judgments', id: j, ...sys })
  }
  await payload.delete({ collection: 'courts', id: ids.court, ...sys })
})

describe('pieces', () => {
  it('prices a call and tells India days apart', () => {
    expect(costUsd('claude-sonnet-5-5', { input_tokens: 1_000_000, output_tokens: 100_000 })).toBeCloseTo(3)
    expect(costUsd('claude-opus-5-5', { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 1_000_000 })).toBeCloseTo(4.2)
    // A fallback model not in the table is priced as the model that was asked for.
    expect(costUsd('claude-unknown', { input_tokens: 1_000_000, output_tokens: 0 }, 'claude-haiku-5-5')).toBeCloseTo(0.1)
    expect(indiaDay(day1)).toBe('2099-03-10')
    expect(indiaDay(day2)).toBe('2099-03-11')
  })

  it('accepts only a complete brief', () => {
    expect(parseDraft(JSON.stringify(goodDraft)).ratio[0].anchors).toHaveLength(3)
    expect(() => parseDraft('not json')).toThrow(/valid JSON/)
    expect(() => parseDraft(JSON.stringify({ ...goodDraft, audioScript: ' ' }))).toThrow(/missing/)
    expect(() => parseDraft(JSON.stringify({ ...goodDraft, ratio: [{ text: 'x' }] }))).toThrow(/missing/)
  })

  it('labels each paragraph with its anchor and says when the text is cut', () => {
    const big = 'x'.repeat(1_400_000)
    const r = judgmentText(
      { title: 'A v. B', decisionDate: '2017-08-24', citations: [{ text: '(2017) 10 SCC 1' }], sensitive: true },
      [{ index: 1, label: 'Chandrachud J.', kind: 'majority' }],
      [1, 2, 3].map((n) => ({ anchor: `o1-p${n}`, opinionIndex: 1, number: n, text: n === 1 ? 'short' : big })),
    )
    expect(r.text).toContain('[o1-p1] short')
    expect(r.text).toContain('names of victims or children must not appear')
    expect(r.truncated).toBe(true)
    expect([...r.anchors]).toEqual(['o1-p1', 'o1-p2'])
    expect(r.text).toMatch(/The text is cut here/)
  })
})

describe('draftBrief', () => {
  it('saves an AI draft, keeps only real paragraph anchors, and logs the cost', async () => {
    const { client, sent } = fakeClient()
    const r = await draftBrief(payload, ids.judgment, { config: cfg(), client, now: () => day1, send: mailbox().send })

    expect(sent[0]).toMatchObject({
      model: 'claude-sonnet-5-5',
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { format: { type: 'json_schema', schema: BRIEF_SCHEMA } },
    })
    expect(JSON.stringify(sent[0].messages)).toContain('[o1-p2] Paragraph 2 on privacy.')

    const brief = await payload.findByID({ collection: 'briefs', id: r.briefId, ...sys })
    expect(brief).toMatchObject({ status: 'ai_draft', draftModel: 'claude-sonnet-5-5', summary: goodDraft.summary, issues: [{ text: goodDraft.issues[0] }] })
    expect(brief.ratio?.[0].anchors).toBe('o1-p2, o1-p1')
    expect(r.droppedAnchors).toEqual(['o9-p99'])

    // 200k in × $2 + 6k out × $10 = $0.46 → ₹39.56
    expect(r.costInr).toBe(39.56)
    const rows = await usage({ day: { equals: indiaDay(day1) }, kind: { equals: 'draft' } })
    expect(rows.docs).toHaveLength(1)
    expect(rows.docs[0]).toMatchObject({ judgment: ids.judgment, inputTokens: 200_000, outputTokens: 6_000, costInr: 39.56 })

    // An AI draft is not verified, so no audio is queued for it.
    const jobs = await payload.count({ collection: 'payload-jobs', where: { taskSlug: { equals: 'generateAudio' }, 'input.briefId': { equals: r.briefId } }, ...sys })
    expect(jobs.totalDocs).toBe(0)
  })

  it('sends no fallback setting for Haiku, which has none', async () => {
    const { client, sent } = fakeClient({ model: 'claude-haiku-5-5' })
    await draftBrief(payload, ids.judgment, { config: cfg({ model: 'claude-haiku-5-5' }), client, now: () => day1, send: mailbox().send })
    expect(sent[0].model).toBe('claude-haiku-5-5')
    expect(sent[0]).not.toHaveProperty('fallbacks')
  })

  it("never overwrites a brief a reviewer has started on", async () => {
    const brief = (await payload.find({ collection: 'briefs', where: { judgment: { equals: ids.judgment } }, ...sys })).docs[0]
    await payload.update({ collection: 'briefs', id: brief.id, data: { status: 'in_review' }, ...sys })
    const { client, sent } = fakeClient()
    await expect(draftBrief(payload, ids.judgment, { config: cfg(), client, now: () => day1 })).rejects.toThrow(/in review/)
    expect(sent).toHaveLength(0)
    await payload.update({ collection: 'briefs', id: brief.id, data: { status: 'flagged' }, ...sys })
    await draftBrief(payload, ids.judgment, { config: cfg(), client, now: () => day1, send: mailbox().send })
    expect((await payload.findByID({ collection: 'briefs', id: brief.id, ...sys })).status).toBe('ai_draft')
  })

  it('refuses when drafting is off or has no key', async () => {
    await expect(draftBrief(payload, ids.judgment, { config: cfg({ enabled: false }) })).rejects.toThrow(/turned off/)
    await expect(draftBrief(payload, ids.judgment, { config: cfg({ apiKey: null }) })).rejects.toThrow(/API key/)
  })

  it('logs the cost of a refused call and saves nothing', async () => {
    const before = (await payload.find({ collection: 'briefs', where: { judgment: { equals: ids.other } }, ...sys })).totalDocs
    const { client } = fakeClient({ stop_reason: 'refusal', content: [] })
    await expect(draftBrief(payload, ids.other, { config: cfg(), client, now: () => day1, send: mailbox().send })).rejects.toThrow(/declined/)
    expect((await usage({ day: { equals: indiaDay(day1) }, judgment: { equals: ids.other } })).docs).toHaveLength(1)
    expect((await payload.find({ collection: 'briefs', where: { judgment: { equals: ids.other } }, ...sys })).totalDocs).toBe(before)
  })
})

describe('daily cap (D5)', () => {
  it('stops at the cap, emails once a day, and starts again the next India day', async () => {
    const box = mailbox()
    const { client, sent } = fakeClient()
    // The check before a call estimates from the text's length (about ₹10 for this short
    // case). The first draft fits; once it has cost ₹39.56, a second estimate passes ₹45.
    const c = cfg({ dailyCapInr: 45 })

    await draftBrief(payload, ids.judgment, { config: c, client, now: () => day1, send: box.send })
    await expect(draftBrief(payload, ids.judgment, { config: c, client, now: () => day1, send: box.send })).rejects.toBeInstanceOf(DraftRefused)
    await expect(draftBrief(payload, ids.judgment, { config: c, client, now: () => day1, send: box.send })).rejects.toThrow(/cap is reached \(₹39\.56 of ₹45/)
    expect(sent).toHaveLength(1)
    expect(box.mails).toHaveLength(1)
    expect(box.mails[0]).toMatchObject({ to: 'editor@example.org', subject: expect.stringMatching(/drafting paused/) })

    await draftBrief(payload, ids.judgment, { config: c, client, now: () => day2, send: box.send })
    expect(sent).toHaveLength(2)
    expect(box.mails).toHaveLength(1)
  })

  it('a cap of ₹0 turns drafting off', async () => {
    const { client, sent } = fakeClient()
    await expect(draftBrief(payload, ids.judgment, { config: cfg({ dailyCapInr: 0 }), client, now: () => day1, send: mailbox().send })).rejects.toThrow(/₹0/)
    expect(sent).toHaveLength(0)
  })
})

describe('draft job', () => {
  it('records the outcome on the judgment for the admin button', async () => {
    await runDraftJob(payload, ids.other, async () => ({ briefId: 1, model: 'claude-sonnet-5-5', costInr: 12.5, droppedAnchors: ['o2-p9'], truncated: false }))
    let j = await payload.findByID({ collection: 'judgments', id: ids.other, ...sys })
    expect(j.drafting).toMatchObject({ status: 'done', message: expect.stringMatching(/₹12\.50.*o2-p9/) })

    await expect(
      runDraftJob(payload, ids.other, async () => {
        throw new Error('Anthropic API error 529: overloaded')
      }),
    ).rejects.toThrow(/overloaded/)
    j = await payload.findByID({ collection: 'judgments', id: ids.other, ...sys })
    expect(j.drafting).toMatchObject({ status: 'failed', message: 'Anthropic API error 529: overloaded' })

    // A refusal is an answer for the reviewer, not a failed job.
    await expect(
      runDraftJob(payload, ids.other, async () => {
        throw new DraftRefused('cap reached')
      }),
    ).resolves.toBe('cap reached')
  })
})
