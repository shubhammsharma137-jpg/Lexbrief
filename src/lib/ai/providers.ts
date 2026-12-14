/**
 * Translation and speech behind one interface each, so the admin can switch
 * between the self-hosted model service and Sarvam without code changes.
 *
 * Sarvam: POST https://api.sarvam.ai/translate and /text-to-speech with the
 * `api-subscription-key` header (docs.sarvam.ai). Self-hosted: the service in
 * services/indic-models, which takes the same language codes.
 */
import type { Language, ServiceConfig, SpeechConfig } from './config'
import { concatWav } from './wav'

export type Fetch = typeof fetch

const SARVAM = 'https://api.sarvam.ai'
const sarvamCode: Record<Language, string> = { en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN' }

export class ProviderError extends Error {}

async function postJson<T>(f: Fetch, url: string, body: unknown, headers: Record<string, string>): Promise<T> {
  const res = await f(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300)
    throw new ProviderError(`${url} answered ${res.status}${detail ? `: ${detail}` : ''}`)
  }
  return (await res.json()) as T
}

const tokenHeader = (c: ServiceConfig): Record<string, string> => (c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {})

function needs(c: ServiceConfig, what: string) {
  if (c.provider === 'none') throw new ProviderError(`${what} is turned off in Settings → AI services`)
  if (c.provider === 'selfHosted' && !c.baseUrl) throw new ProviderError(`${what}: set the self-hosted service URL`)
  if (c.provider === 'sarvam' && !c.apiKey) throw new ProviderError(`${what}: add the Sarvam API key`)
}

/** Translates English sentences, one request per sentence (Sarvam caps input at 1,000–2,000 characters). */
export async function translate(c: ServiceConfig, sentences: string[], target: Language, f: Fetch = fetch): Promise<string[]> {
  if (target === 'en') return sentences
  needs(c, 'Translation')
  if (c.provider === 'selfHosted') {
    const r = await postJson<{ translations: string[] }>(f, `${c.baseUrl}/translate`, { texts: sentences, source: 'en', target }, tokenHeader(c))
    if (r.translations?.length !== sentences.length) throw new ProviderError('self-hosted translate returned the wrong number of sentences')
    return r.translations
  }
  const out: string[] = []
  for (const input of sentences) {
    const r = await postJson<{ translated_text: string }>(
      f,
      `${SARVAM}/translate`,
      { input, source_language_code: 'en-IN', target_language_code: sarvamCode[target], model: c.model || 'sarvam-translate:v1', mode: 'formal' },
      { 'api-subscription-key': c.apiKey! },
    )
    out.push(r.translated_text)
  }
  return out
}

/** One WAV per sentence, so the player can highlight the sentence being read (R12). */
export async function speak(c: SpeechConfig, sentences: string[], lang: Language, f: Fetch = fetch): Promise<Buffer[]> {
  needs(c, 'Speech')
  const voice = c.voices[lang]
  if (c.provider === 'selfHosted') {
    const r = await postJson<{ audios: string[] }>(f, `${c.baseUrl}/speak`, { texts: sentences, language: lang, voice: voice ?? null }, tokenHeader(c))
    if (r.audios?.length !== sentences.length) throw new ProviderError('self-hosted speak returned the wrong number of clips')
    return r.audios.map((a) => Buffer.from(a, 'base64'))
  }
  const out: Buffer[] = []
  for (const text of sentences) {
    const r = await postJson<{ audios: string[] }>(
      f,
      `${SARVAM}/text-to-speech`,
      {
        text,
        language_code: sarvamCode[lang],
        model: c.model || 'bulbul:v3',
        ...(voice ? { speaker: voice } : {}),
        speech_sample_rate: 22050,
        output_audio_codec: 'wav',
      },
      { 'api-subscription-key': c.apiKey! },
    )
    if (!r.audios?.length) throw new ProviderError('Sarvam returned no audio')
    out.push(concatWav(r.audios.map((a) => Buffer.from(a, 'base64'))))
  }
  return out
}
