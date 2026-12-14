import { createHash } from 'node:crypto'
import type { Payload } from 'payload'

import { saveMedia } from '../storage'
import { type AiConfig, type Language, getAiConfig } from './config'
import { type Fetch, speak, translate } from './providers'
import { splitSentences } from './sentences'
import { joinWav } from './wav'

const sys = { overrideAccess: true } as const

export type AudioResult = { language: Language; status: 'made' | 'unchanged' | 'failed'; url?: string; duration?: number; error?: string }

/**
 * Makes the audio brief of a verified brief in every language chosen in Settings →
 * AI services: translate the English script sentence by sentence, voice each
 * sentence, join them and record when each sentence starts (R12). A language
 * whose script and voice have not changed since the last run is skipped.
 */
export async function generateAudio(payload: Payload, briefId: number, opts: { config?: AiConfig; fetch?: Fetch } = {}): Promise<AudioResult[]> {
  const brief = await payload.findByID({ collection: 'briefs', id: briefId, depth: 1, ...sys })
  if (brief.status !== 'verified') throw new Error('audio is only made for verified briefs')
  const script = brief.audioScript?.trim()
  if (!script) throw new Error('the brief has no audio script')
  const judgment = typeof brief.judgment === 'object' ? brief.judgment : await payload.findByID({ collection: 'judgments', id: brief.judgment, depth: 0, ...sys })

  const config = opts.config ?? (await getAiConfig(payload))
  if (config.speech.provider === 'none') return []
  const english = splitSentences(script)
  const results: AudioResult[] = []

  for (const language of config.speech.languages) {
    try {
      const fingerprint = createHash('sha256')
        .update(JSON.stringify([script, language, config.speech.provider, config.speech.model, config.speech.voices[language] ?? '', config.translation.provider]))
        .digest('hex')
        .slice(0, 16)
      const existing = await payload.find({
        collection: 'audio-briefs',
        where: { judgment: { equals: judgment.id }, language: { equals: language } },
        limit: 1,
        depth: 0,
        ...sys,
      })
      if (existing.docs[0]?.scriptHash === fingerprint) {
        results.push({ language, status: 'unchanged', url: existing.docs[0].url })
        continue
      }

      const sentences = await translate(config.translation, english, language, opts.fetch)
      const clips = await speak(config.speech, sentences, language, opts.fetch)
      const { wav, timings, duration } = joinWav(clips)
      const url = await saveMedia(`audio/${judgment.slug}-${language}-${fingerprint}.wav`, wav)
      const data = {
        judgment: judgment.id,
        language,
        url,
        durationSeconds: duration,
        voice: [config.speech.provider, config.speech.model, config.speech.voices[language]].filter(Boolean).join(' · '),
        scriptHash: fingerprint,
        sentences: sentences.map((text, i) => ({ text, ...timings[i] })),
      }
      if (existing.docs[0]) await payload.update({ collection: 'audio-briefs', id: existing.docs[0].id, data, ...sys })
      else await payload.create({ collection: 'audio-briefs', data, ...sys })
      results.push({ language, status: 'made', url, duration })
    } catch (e) {
      results.push({ language, status: 'failed', error: (e as Error).message })
    }
  }
  return results
}
