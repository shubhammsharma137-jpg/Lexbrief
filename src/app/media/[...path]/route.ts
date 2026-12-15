import { CONTENT_TYPES as TYPES, readMedia } from '@/lib/storage'

/**
 * Serves generated audio from the media store (local disk, or the bucket when it has
 * no public URL), with range requests so players can seek.
 */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const key = (await params).path.join('/')
  const type = TYPES[key.split('.').pop() ?? '']
  const body = type ? await readMedia(key) : null
  if (!body) return new Response('Not found', { status: 404 })

  const headers = { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable' }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '')
  if (range && (range[1] || range[2])) {
    const size = body.length
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })
    return new Response(new Uint8Array(body.subarray(start, end + 1)), {
      status: 206,
      headers: { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) },
    })
  }
  return new Response(new Uint8Array(body), { headers: { ...headers, 'content-length': String(body.length) } })
}
