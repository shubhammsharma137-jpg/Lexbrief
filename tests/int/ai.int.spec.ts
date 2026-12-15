import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { generateAudio } from '@/lib/ai/audio'
import type { AiConfig } from '@/lib/ai/config'
import { getAiConfig } from '@/lib/ai/config'
import { speak, translate } from '@/lib/ai/providers'
import { MASK, decryptSecret, encryptSecret, isEncrypted } from '@/lib/ai/secrets'
import { splitSentences } from '@/lib/ai/sentences'
import { joinWav, readWav, writeWav } from '@/lib/ai/wav'

/** A WAV of `seconds` of silence at 16 kHz mono, 16-bit. */
const noDrafting: AiConfig['drafting'] = { enabled: false, model: 'claude-sonnet-5-5', apiKey: null, dailyCapInr: 0, usdToInr: 86, alertEmail: null }
const clip = (seconds: number) => writeWav({ sampleRate: 16000, channels: 1, bitsPerSample: 16, data: Buffer.alloc(Math.round(seconds * 16000) * 2) })
const b64 = (b: Buffer) => b.toString('base64')

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> }
function fakeFetch(answer: (c: Call) => unknown) {
  const calls: Call[] = []
  const f = (async (url: string, init: RequestInit) => {
    const call = { url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) }
    calls.push(call)
    return new Response(JSON.stringify(answer(call)), { status: 200 })
  }) as unknown as typeof fetch
  return { f, calls }
}

describe('API key encryption', () => {
  it('round-trips and never stores the plain key', () => {
    const stored = encryptSecret('sk-test-1234')
    expect(isEncrypted(stored)).toBe(true)
    expect(stored).not.toContain('1234')
    expect(decryptSecret(stored)).toBe('sk-test-1234')
    expect(encryptSecret('sk-test-1234')).not.toBe(stored)
  })
})

describe('splitSentences', () => {
  it('does not split on legal abbreviations', () => {
    expect(
      splitSentences('In K.S. Puttaswamy v. Union of India, nine judges sat. Chandrachud J. wrote for four. Art. 21 protects privacy! What of M.P. Sharma?'),
    ).toEqual([
      'In K.S. Puttaswamy v. Union of India, nine judges sat.',
      'Chandrachud J. wrote for four.',
      'Art. 21 protects privacy!',
      'What of M.P. Sharma?',
    ])
  })

  it('splits Hindi on the danda', () => {
    expect(splitSentences('निजता मौलिक अधिकार है। यह अनुच्छेद 21 में है।')).toHaveLength(2)
  })
})

describe('joinWav', () => {
  it('times each clip, with pauses between them', () => {
    const { wav, timings, duration } = joinWav([clip(1), clip(2)], 0.5)
    expect(timings).toEqual([
      { start: 0, end: 1 },
      { start: 1.5, end: 3.5 },
    ])
    expect(duration).toBe(3.5)
    expect(readWav(wav).data.length).toBe(3.5 * 16000 * 2)
  })

  it('refuses clips in different formats', () => {
    const other = writeWav({ sampleRate: 22050, channels: 1, bitsPerSample: 16, data: Buffer.alloc(100) })
    expect(() => joinWav([clip(1), other])).toThrow(/different formats/)
  })
})

describe('providers', () => {
  const sarvam = { provider: 'sarvam' as const, baseUrl: null, model: null, apiKey: 'sv-key' }

  it('sends Sarvam translate requests in its documented shape', async () => {
    const { f, calls } = fakeFetch((c) => ({ translated_text: `hi:${c.body.input}` }))
    expect(await translate(sarvam, ['One.', 'Two.'], 'hi', f)).toEqual(['hi:One.', 'hi:Two.'])
    expect(calls[0].url).toBe('https://api.sarvam.ai/translate')
    expect(calls[0].headers['api-subscription-key']).toBe('sv-key')
    expect(calls[0].body).toMatchObject({ input: 'One.', source_language_code: 'en-IN', target_language_code: 'hi-IN', model: 'sarvam-translate:v1' })
  })

  it('does not translate English', async () => {
    const { f, calls } = fakeFetch(() => ({}))
    expect(await translate(sarvam, ['One.'], 'en', f)).toEqual(['One.'])
    expect(calls).toHaveLength(0)
  })

  it('calls the self-hosted service once for all sentences, with its token', async () => {
    const { f, calls } = fakeFetch(() => ({ audios: [b64(clip(1)), b64(clip(1))] }))
    const clips = await speak({ provider: 'selfHosted', baseUrl: 'http://models:8000', model: null, apiKey: 'tok', languages: ['ta'], voices: { ta: 'Jaya' } }, ['A.', 'B.'], 'ta', f)
    expect(clips).toHaveLength(2)
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('http://models:8000/speak')
    expect(calls[0].headers.authorization).toBe('Bearer tok')
    expect(calls[0].body).toEqual({ texts: ['A.', 'B.'], language: 'ta', voice: 'Jaya' })
  })

  it('says what is missing instead of calling a service', async () => {
    await expect(translate({ ...sarvam, apiKey: null }, ['x'], 'ta')).rejects.toThrow(/Sarvam API key/)
    await expect(translate({ ...sarvam, provider: 'none' }, ['x'], 'ta')).rejects.toThrow(/turned off/)
  })
})

describe('AI settings and audio generation', () => {
  let payload: Payload
  let dir: string
  const tag = `ai-${Date.now()}`
  const ids: Record<string, number> = {}
  const sys = { overrideAccess: true } as const

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    dir = mkdtempSync(path.join(tmpdir(), 'lexbrief-media-'))
    process.env.MEDIA_DIR = dir
    const court = await payload.create({ collection: 'courts', data: { name: `Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })
    const j = await payload.create({
      collection: 'judgments',
      data: { title: `Audio ${tag}`, slug: `audio-${tag}`, court: court.id, decisionDate: '2017-08-24', visibility: 'published' },
      ...sys,
    })
    const brief = await payload.create({
      collection: 'briefs',
      data: { judgment: j.id, status: 'verified', audioScript: 'Privacy is a fundamental right. Art. 21 protects it.' },
      context: { skipAudio: true },
      ...sys,
    })
    Object.assign(ids, { court: court.id, judgment: j.id, brief: brief.id })
  })

  afterAll(async () => {
    await payload.delete({ collection: 'audio-briefs', where: { judgment: { equals: ids.judgment } }, ...sys })
    await payload.delete({ collection: 'briefs', where: { judgment: { equals: ids.judgment } }, ...sys })
    await payload.delete({ collection: 'judgments', where: { id: { equals: ids.judgment } }, ...sys })
    await payload.delete({ collection: 'courts', where: { id: { equals: ids.court } }, ...sys })
    await payload.updateGlobal({ slug: 'ai-settings', data: { translation: { provider: 'none', apiKeyRemove: true }, speech: { provider: 'none', apiKeyRemove: true } }, ...sys })
    rmSync(dir, { recursive: true, force: true })
  })

  it('stores keys encrypted, shows a mask, and keeps the key when the mask is saved back', async () => {
    await payload.updateGlobal({ slug: 'ai-settings', data: { speech: { provider: 'sarvam', apiKey: 'sv-secret-9876', languages: ['en'] } }, ...sys })
    const shown = await payload.findGlobal({ slug: 'ai-settings', ...sys })
    expect(shown.speech?.apiKey).toBe(MASK)
    expect(JSON.stringify(shown)).not.toContain('sv-secret-9876')

    await payload.updateGlobal({ slug: 'ai-settings', data: { speech: { ...shown.speech, apiKey: MASK } }, ...sys })
    expect((await getAiConfig(payload)).speech.apiKey).toBe('sv-secret-9876')

    await payload.updateGlobal({ slug: 'ai-settings', data: { speech: { provider: 'sarvam', apiKeyRemove: true } }, ...sys })
    expect((await getAiConfig(payload)).speech.apiKey).toBeNull()
  })

  it('keeps the settings from readers and reviewers', async () => {
    await expect(payload.findGlobal({ slug: 'ai-settings', overrideAccess: false })).rejects.toThrow()
  })

  it('makes timed audio in each language, and skips a language whose script has not changed', async () => {
    const cfg: AiConfig = {
      drafting: noDrafting,
      translation: { provider: 'sarvam', baseUrl: null, model: null, apiKey: 'k' },
      speech: { provider: 'sarvam', baseUrl: null, model: 'bulbul:v3', apiKey: 'k', languages: ['en', 'hi'], voices: { en: 'anand' } },
    }
    const { f, calls } = fakeFetch((c) => (c.url.endsWith('/translate') ? { translated_text: `हिन्दी ${c.body.input}` } : { audios: [b64(clip(1))] }))

    const first = await generateAudio(payload, ids.brief, { config: cfg, fetch: f })
    expect(first.map((r) => [r.language, r.status])).toEqual([
      ['en', 'made'],
      ['hi', 'made'],
    ])
    const en = await payload.find({ collection: 'audio-briefs', where: { judgment: { equals: ids.judgment }, language: { equals: 'en' } }, ...sys })
    expect(en.docs[0].durationSeconds).toBe(2.4)
    expect(en.docs[0].sentences).toEqual([
      { text: 'Privacy is a fundamental right.', start: 0, end: 1 },
      { text: 'Art. 21 protects it.', start: 1.35, end: 2.35 },
    ])
    const file = path.join(dir, en.docs[0].url.replace(/^\/media\//, ''))
    expect(readWav(readFileSync(file)).sampleRate).toBe(16000)
    expect(calls.filter((c) => c.url.endsWith('/text-to-speech'))[0].body).toMatchObject({ language_code: 'en-IN', speaker: 'anand', model: 'bulbul:v3' })

    const before = calls.length
    const again = await generateAudio(payload, ids.brief, { config: cfg, fetch: f })
    expect(again.every((r) => r.status === 'unchanged')).toBe(true)
    expect(calls.length).toBe(before)
  })

  it('reports a failing language without losing the others', async () => {
    const cfg: AiConfig = {
      drafting: noDrafting,
      translation: { provider: 'none', baseUrl: null, model: null, apiKey: null },
      speech: { provider: 'sarvam', baseUrl: null, model: 'bulbul:v4-flash', apiKey: 'k', languages: ['en', 'ta'], voices: {} },
    }
    const { f } = fakeFetch(() => ({ audios: [b64(clip(1))] }))
    const r = await generateAudio(payload, ids.brief, { config: cfg, fetch: f })
    expect(r.find((x) => x.language === 'en')?.status).toBe('made')
    expect(r.find((x) => x.language === 'ta')).toMatchObject({ status: 'failed', error: expect.stringMatching(/Translation is turned off/) })
  })
})
