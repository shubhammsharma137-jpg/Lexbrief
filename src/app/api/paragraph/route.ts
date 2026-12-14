import { NextResponse } from 'next/server'

import { getPublishedParagraph } from '@/lib/content'
import { parseParagraphAnchor } from '@/lib/content/paragraphs'

/** GET /api/paragraph?slug=…&anchor=o1-p185: one paragraph of a published judgment. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const slug = url.searchParams.get('slug') ?? ''
  const anchor = url.searchParams.get('anchor') ?? ''
  if (!/^[a-z0-9-]{1,200}$/.test(slug) || !parseParagraphAnchor(anchor)) {
    return NextResponse.json({ error: 'bad request' }, { status: 400 })
  }
  const para = await getPublishedParagraph(slug, anchor)
  if (!para) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json(para, { headers: { 'Cache-Control': 'public, max-age=300' } })
}
