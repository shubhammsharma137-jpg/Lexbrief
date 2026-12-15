import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { briefStatuses, getTrack } from '@/lib/content'
import { BRIEF_STATUS_LABELS } from '@/lib/content/status'
import { CaseRow } from '../../components/CaseRow'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const t = await getTrack(slug)
  return { title: t ? `${t.track.title} · playlist` : 'Playlist not found' }
}

export default async function PlaylistPage({ params }: Props) {
  const { slug } = await params
  const data = await getTrack(slug)
  if (!data) notFound()
  const { track, items } = data
  const statuses = await briefStatuses(items.map((i) => i.judgment.id))
  const total = track.items?.length ?? 0

  return (
    <>
      <header className="page-head wrap">
        <p className="eyebrow">Playlist</p>
        <h1>{track.title}</h1>
        {track.description && <p className="standfirst">{track.description}</p>}
      </header>
      <section className="section wrap" aria-label="Cases in this playlist">
        <div className="section-head">
          <h2>Cases, in study order</h2>
          <span className="case-side tnum">
            {items.length} of {total} published
          </span>
        </div>
        {items.length === 0 ? (
          <p className="empty">No case in this playlist has been published yet.</p>
        ) : (
          <ol className="casebook">
            {items.map((item, i) => {
              const s = statuses.get(item.judgment.id)
              return (
                <li key={item.judgment.id}>
                  <CaseRow item={item} number={i + 1} statusLabel={s ? BRIEF_STATUS_LABELS[s] : 'Text only'} />
                </li>
              )
            })}
          </ol>
        )}
        {items.length < total && (
          <p className="search-hint" style={{ textAlign: 'left' }}>
            The remaining cases appear once a legal reviewer has checked their text.
          </p>
        )}
      </section>
    </>
  )
}
