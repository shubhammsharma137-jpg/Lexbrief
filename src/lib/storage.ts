import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

/**
 * Where generated audio lives.
 *
 * - Default: the server's own disk (MEDIA_DIR, default ./media), served by /media/[...path].
 * - MEDIA_STORAGE=s3: any S3-compatible bucket (Cloudflare R2, Backblaze B2, AWS S3).
 *   With MEDIA_PUBLIC_URL set (the bucket's public or custom domain), players fetch the
 *   file from there and the app is not in the path. Without it, /media/... reads the
 *   object from the bucket, so a private bucket also works.
 *
 * Callers keep only the URL that saveMedia returns.
 */
export interface MediaStore {
  put(key: string, body: Buffer, contentType: string): Promise<void>
  get(key: string): Promise<Buffer | null>
}

const SAFE = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/

export const CONTENT_TYPES: Record<string, string> = { wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg' }

export const mediaDir = () => path.resolve(process.env.MEDIA_DIR || 'media')

export const diskStore = (dir = mediaDir()): MediaStore => ({
  async put(key, body) {
    const file = path.join(dir, key)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(`${file}.part`, body)
    await rename(`${file}.part`, file)
  },
  get: (key) => readFile(path.join(dir, key)).catch(() => null),
})

type Sender = Pick<S3Client, 'send'>

export function s3Store(bucket: string, client: Sender): MediaStore {
  return {
    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, CacheControl: 'public, max-age=31536000, immutable' }),
      )
    },
    async get(key) {
      try {
        const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
        return out.Body ? Buffer.from(await out.Body.transformToByteArray()) : null
      } catch (e) {
        if ((e as { name?: string }).name === 'NoSuchKey') return null
        throw e
      }
    },
  }
}

function required(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`MEDIA_STORAGE=s3 needs ${name}`)
  return v
}

let cached: MediaStore | undefined

export function mediaStore(): MediaStore {
  if (cached) return cached
  if (process.env.MEDIA_STORAGE === 's3') {
    const client = new S3Client({
      endpoint: process.env.S3_ENDPOINT || undefined,
      region: process.env.S3_REGION || 'auto',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      credentials: { accessKeyId: required('S3_ACCESS_KEY_ID'), secretAccessKey: required('S3_SECRET_ACCESS_KEY') },
    })
    cached = s3Store(required('S3_BUCKET'), client)
  } else {
    cached = diskStore()
  }
  return cached
}

/** The URL readers will fetch for a stored key. */
export function mediaUrl(key: string): string {
  const base = process.env.MEDIA_STORAGE === 's3' ? process.env.MEDIA_PUBLIC_URL?.replace(/\/+$/, '') : undefined
  return base ? `${base}/${key}` : `/media/${key}`
}

export async function saveMedia(key: string, body: Buffer, store: MediaStore = mediaStore()): Promise<string> {
  if (!SAFE.test(key)) throw new Error(`unsafe media key ${key}`)
  const type = CONTENT_TYPES[key.split('.').pop() ?? '']
  if (!type) throw new Error(`unknown media type for ${key}`)
  await store.put(key, body, type)
  return mediaUrl(key)
}

export async function readMedia(key: string, store: MediaStore = mediaStore()): Promise<Buffer | null> {
  if (!SAFE.test(key)) return null
  return store.get(key)
}
