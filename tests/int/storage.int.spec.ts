import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { afterAll, afterEach, describe, expect, it } from 'vitest'

import { diskStore, mediaUrl, readMedia, s3Store, saveMedia } from '@/lib/storage'

/** Media storage: disk by default, any S3-compatible bucket with MEDIA_STORAGE=s3. */
let dir: string | undefined
afterAll(async () => {
  if (dir) await rm(dir, { recursive: true, force: true })
})

const env = { ...process.env }
afterEach(() => {
  process.env = { ...env }
})

describe('disk store', () => {
  it('saves under a safe key and reads it back', async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'lexbrief-media-'))
    const store = diskStore(dir)
    expect(await saveMedia('audio/case-en-abc.wav', Buffer.from('RIFF'), store)).toBe('/media/audio/case-en-abc.wav')
    expect((await readMedia('audio/case-en-abc.wav', store))?.toString()).toBe('RIFF')
    expect(await readMedia('audio/missing.wav', store)).toBeNull()
  })

  it('refuses unsafe keys and unknown types', async () => {
    const store = diskStore(dir ?? tmpdir())
    await expect(saveMedia('../etc/passwd.wav', Buffer.from('x'), store)).rejects.toThrow(/unsafe/)
    await expect(saveMedia('audio/Case.wav', Buffer.from('x'), store)).rejects.toThrow(/unsafe/)
    await expect(saveMedia('audio/case.exe', Buffer.from('x'), store)).rejects.toThrow(/unknown media type/)
    expect(await readMedia('../secret', store)).toBeNull()
  })
})

describe('S3-compatible store', () => {
  function fakeBucket() {
    const objects = new Map<string, { body: Buffer; type?: string; cache?: string }>()
    const send = async (cmd: unknown) => {
      if (cmd instanceof PutObjectCommand) {
        const i = cmd.input
        objects.set(`${i.Bucket}/${i.Key}`, { body: i.Body as Buffer, type: i.ContentType, cache: i.CacheControl })
        return {}
      }
      if (cmd instanceof GetObjectCommand) {
        const o = objects.get(`${cmd.input.Bucket}/${cmd.input.Key}`)
        if (!o) throw Object.assign(new Error('The specified key does not exist.'), { name: 'NoSuchKey' })
        return { Body: { transformToByteArray: async () => new Uint8Array(o.body) } }
      }
      throw new Error('unexpected command')
    }
    return { objects, client: { send } as never }
  }

  it('puts objects with their content type and long caching, and reads them back', async () => {
    const { objects, client } = fakeBucket()
    const store = s3Store('lexbrief-media', client)
    await saveMedia('audio/case-hi-abc.wav', Buffer.from('RIFF'), store)
    expect(objects.get('lexbrief-media/audio/case-hi-abc.wav')).toMatchObject({ type: 'audio/wav', cache: 'public, max-age=31536000, immutable' })
    expect((await readMedia('audio/case-hi-abc.wav', store))?.toString()).toBe('RIFF')
    expect(await readMedia('audio/missing.wav', store)).toBeNull()
  })

  it('links to the public bucket URL when one is set, else through /media', () => {
    process.env.MEDIA_STORAGE = 's3'
    process.env.MEDIA_PUBLIC_URL = 'https://media.example.org/'
    expect(mediaUrl('audio/x.wav')).toBe('https://media.example.org/audio/x.wav')
    delete process.env.MEDIA_PUBLIC_URL
    expect(mediaUrl('audio/x.wav')).toBe('/media/audio/x.wav')
    process.env.MEDIA_STORAGE = ''
    process.env.MEDIA_PUBLIC_URL = 'https://media.example.org'
    expect(mediaUrl('audio/x.wav')).toBe('/media/audio/x.wav')
  })
})
