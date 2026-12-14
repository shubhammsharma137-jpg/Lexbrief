import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Where generated audio lives. For now the server's own disk (MEDIA_DIR, default
 * ./media), served by /media/[...path]. Moving to S3-compatible storage
 * (Cloudflare R2, Backblaze B2) means another implementation of these two
 * functions; callers only keep the returned URL.
 */
export const mediaDir = () => path.resolve(process.env.MEDIA_DIR || 'media')

const SAFE = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/

export async function saveMedia(key: string, body: Buffer): Promise<string> {
  if (!SAFE.test(key)) throw new Error(`unsafe media key ${key}`)
  const file = path.join(mediaDir(), key)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(`${file}.part`, body)
  await rename(`${file}.part`, file)
  return `/media/${key}`
}

export async function readMedia(key: string): Promise<Buffer | null> {
  if (!SAFE.test(key)) return null
  return readFile(path.join(mediaDir(), key)).catch(() => null)
}
