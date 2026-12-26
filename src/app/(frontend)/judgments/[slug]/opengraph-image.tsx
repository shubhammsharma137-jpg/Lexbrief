import { ImageResponse } from 'next/og'

import { getPublishedJudgment } from '@/lib/content'
import { primaryCitation } from '@/lib/content/format'

export const alt = 'LexBrief case card'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** The card shown when a case link is shared: wordmark, case name, citation, court. In LexBrief's frame colours. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const bundle = await getPublishedJudgment((await params).slug)
  const title = bundle?.judgment.title ?? 'LexBrief'
  const citation = bundle ? primaryCitation(bundle.judgment) : null
  const verified = bundle?.brief?.status === 'verified'
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#f4f1ec', padding: 72, borderTop: '24px solid #140707' }}>
        <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, color: '#140707' }}>
          Lex<span style={{ color: '#7d0f17' }}>Brief</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 64, fontWeight: 700, color: '#1a1414', lineHeight: 1.1 }}>{title}</div>
          <div style={{ fontSize: 34, color: '#5a5048' }}>{[citation, 'Supreme Court of India'].filter(Boolean).join(' · ')}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 28, color: verified ? '#1d5a43' : '#7d0f17' }}>
          <div style={{ width: 40, height: 6, background: verified ? '#1d5a43' : '#7d0f17' }} />
          {verified ? 'Brief verified by a legal reviewer' : 'Brief, audio and paragraph links'}
        </div>
      </div>
    ),
    size,
  )
}
