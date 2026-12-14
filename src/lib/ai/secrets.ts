import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

/**
 * API keys typed into the admin are stored encrypted (AES-256-GCM). The key is
 * derived from AI_KEYS_SECRET, or PAYLOAD_SECRET when that is not set, so a
 * database dump alone does not reveal provider keys. Changing the secret makes
 * stored keys unreadable: they must be entered again.
 */
const PREFIX = 'enc:v1:'

function key(): Buffer {
  const secret = process.env.AI_KEYS_SECRET || process.env.PAYLOAD_SECRET
  if (!secret) throw new Error('AI_KEYS_SECRET or PAYLOAD_SECRET must be set to store API keys')
  return createHash('sha256').update(`lexbrief-ai-keys:${secret}`).digest()
}

export const isEncrypted = (value: string) => value.startsWith(PREFIX)

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}

export function decryptSecret(stored: string): string {
  if (!isEncrypted(stored)) return stored
  const raw = Buffer.from(stored.slice(PREFIX.length), 'base64')
  const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
  decipher.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
}

/** What the admin shows instead of a stored key. */
export const MASK = '•••• saved'
