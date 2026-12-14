import type { Payload } from 'payload'

import { decryptSecret } from './secrets'

export type Language = 'en' | 'hi' | 'ta'
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', hi: 'हिन्दी', ta: 'தமிழ்' }

export type ServiceConfig = { provider: 'none' | 'selfHosted' | 'sarvam'; baseUrl: string | null; model: string | null; apiKey: string | null }
export type SpeechConfig = ServiceConfig & { languages: Language[]; voices: Partial<Record<Language, string>> }
export type AiConfig = { translation: ServiceConfig; speech: SpeechConfig }

type Group = { provider?: string | null; baseUrl?: string | null; model?: string | null; apiKeyStored?: string | null } | null | undefined

function service(g: Group): ServiceConfig {
  const provider = g?.provider === 'selfHosted' || g?.provider === 'sarvam' ? g.provider : 'none'
  return {
    provider,
    baseUrl: g?.baseUrl?.trim().replace(/\/+$/, '') || null,
    model: g?.model?.trim() || null,
    apiKey: g?.apiKeyStored ? decryptSecret(g.apiKeyStored) : null,
  }
}

/** The admin's choices with keys decrypted. Server-only: never pass the result to a client component. */
export async function getAiConfig(payload: Payload): Promise<AiConfig> {
  const s = await payload.findGlobal({ slug: 'ai-settings', overrideAccess: true, depth: 0 })
  const speech = s.speech
  return {
    translation: service(s.translation),
    speech: {
      ...service(speech),
      languages: ((speech?.languages ?? ['en']) as Language[]).filter((l) => l in LANGUAGE_NAMES),
      voices: { en: speech?.voiceEn || undefined, hi: speech?.voiceHi || undefined, ta: speech?.voiceTa || undefined },
    },
  }
}
