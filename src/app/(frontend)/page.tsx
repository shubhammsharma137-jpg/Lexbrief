import Link from 'next/link'

import { briefStatuses, getTrack } from '@/lib/content'
import { BRIEF_STATUS_LABELS } from '@/lib/content/status'
import { CaseRow } from './components/CaseRow'

export const dynamic = 'force-dynamic'

const TRACK = 'constitutional-law'

export default async function HomePage() {
  const track = await getTrack(TRACK)
  const items = track?.items ?? []
  const statuses = await briefStatuses(items.map((i) => i.judgment.id))

  return (
    <>
      <section className="page-head wrap" aria-labelledby="home-title">
        <p className="eyebrow">Supreme Court of India</p>
        <h1 id="home-title">Landmark judgments, briefed and verified.</h1>
        <p className="standfirst">
          Listen to a two-minute brief, read the structured brief, then go to the paragraphs that
          matter in the full judgment.
        </p>
        <form className="search" role="search" action="/search">
          <label htmlFor="q" className="sr-only">
            Search judgments or look up a citation
          </label>
          <input id="q" name="q" type="search" placeholder="Case name, topic or (2017) 10 SCC 1" />
          <button className="btn btn-primary" type="submit">
            Search
          </button>
        </form>
        <p className="search-hint">Search covers published cases only.</p>
      </section>

      <section className="section wrap" aria-labelledby="track-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">Playlist</p>
            <h2 id="track-title">{track?.track.title ?? 'Constitutional Law'}</h2>
          </div>
          {items.length > 0 && <Link href={`/playlists/${TRACK}`}>All {items.length} cases</Link>}
        </div>
        {items.length === 0 ? (
          <p className="empty">
            The first cases are being reviewed. They appear here once a legal reviewer publishes
            them.
          </p>
        ) : (
          <ol className="casebook">
            {items.slice(0, 6).map((item, i) => (
              <li key={item.judgment.id}>
                <CaseRow
                  item={item}
                  number={i + 1}
                  statusLabel={(() => {
                    const s = statuses.get(item.judgment.id)
                    return s ? BRIEF_STATUS_LABELS[s] : null
                  })()}
                />
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  )
}
