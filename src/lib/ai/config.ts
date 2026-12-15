import type { Payload } from 'payload'

import { decryptSecret } from './secrets'

export type Language = 'en' | 'hi' | 'ta'
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', hi: 'हिन्दी', ta: 'தமிழ்' }

export type ServiceConfig = { provider: 'none' | 'selfHosted' | 'sarvam'; baseUrl: string | null; model: string | null; apiKey: string | null }
export type SpeechConfig = ServiceConfig & { languages: Language[]; voices: Partial<Record<Language, string>> }
export const DRAFT_MODELS = ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'] as const
export type DraftModel = (typeof DRAFT_MODELS)[number]
export type DraftingConfig = {
  enabled: boolean
  model: DraftModel
  apiKey: string | null
  dailyCapInr: number
  usdToInr: number
  alertEmail: string | null
}
export type AiConfig = { translation: ServiceConfig; speech: SpeechConfig; drafting: DraftingConfig }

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
  const d = s.drafting
  const model = DRAFT_MODELS.find((m) => m === d?.model) ?? 'claude-sonnet-5-5'
  return {
    drafting: {
      enabled: d?.provider === 'anthropic',
      model,
      apiKey: (d?.apiKeyStored ? decryptSecret(d.apiKeyStored) : null) || process.env.ANTHROPIC_API_KEY || null,
      dailyCapInr: d?.dailyCapInr ?? 500,
      usdToInr: d?.usdToInr ?? 86,
      alertEmail: d?.alertEmail || null,
    },
    translation: service(s.translation),
    speech: {
      ...service(speech),
      languages: ((speech?.languages ?? ['en']) as Language[]).filter((l) => l in LANGUAGE_NAMES),
      voices: { en: speech?.voiceEn || undefined, hi: speech?.voiceHi || undefined, ta: speech?.voiceTa || undefined },
    },
  }
}
