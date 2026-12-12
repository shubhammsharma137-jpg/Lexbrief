import { paragraphLabel, parseParagraphAnchor } from '@/lib/content/paragraphs'
import type { Brief, Paragraph } from '@/payload-types'

function Pinpoints({ anchors, opinionCount }: { anchors?: string | null; opinionCount: number }) {
  const refs = (anchors ?? '')
    .split(',')
    .map((a) => a.trim())
    .filter((a) => parseParagraphAnchor(a))
  if (refs.length === 0) return null
  return (
    <span className="pinpoints">
      (
      {refs.map((a, i) => (
        <span key={a}>
          {i > 0 && ', '}
          <a href={`#${a}`}>{paragraphLabel(parseParagraphAnchor(a)!, opinionCount)}</a>
        </span>
      ))}
      )
    </span>
  )
}

export function BriefView({ brief, keyParas, opinionCount }: { brief: Brief; keyParas: Paragraph[]; opinionCount: number }) {
  return (
    <div>
      {brief.summary && (
        <section className="brief-section" style={{ borderTop: 0 }}>
          <h2 className="sidehead">Summary</h2>
          <p>{brief.summary}</p>
        </section>
      )}
      {brief.holding && (
        <section className="brief-section">
          <h2 className="sidehead">Held</h2>
          <p className="holding">{brief.holding}</p>
        </section>
      )}
      {brief.facts && (
        <section className="brief-section">
          <h2 className="sidehead">Facts</h2>
          {brief.facts.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      )}
      {(brief.issues ?? []).length > 0 && (
        <section className="brief-section">
          <h2 className="sidehead">Issues</h2>
          <ol>
            {brief.issues!.map((i) => (
              <li key={i.id}>{i.text}</li>
            ))}
          </ol>
        </section>
      )}
      {(brief.ratio ?? []).length > 0 && (
        <section className="brief-section">
          <h2 className="sidehead">Ratio</h2>
          <ol>
            {brief.ratio!.map((r) => (
              <li key={r.id}>
                {r.text} <Pinpoints anchors={r.anchors} opinionCount={opinionCount} />
              </li>
            ))}
          </ol>
        </section>
      )}
      {(brief.obiter ?? []).length > 0 && (
        <section className="brief-section">
          <h2 className="sidehead">Obiter</h2>
          <ul>
            {brief.obiter!.map((o) => (
              <li key={o.id}>
                {o.text} <Pinpoints anchors={o.anchors} opinionCount={opinionCount} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {keyParas.length > 0 && (
        <section className="brief-section">
          <h2 className="sidehead">Key paragraphs</h2>
          <ul>
            {keyParas.map((p) => (
              <li key={p.id}>
                <a href={`#${p.anchor}`}>{paragraphLabel(p, opinionCount)}</a>
                {' — '}
                {p.text.slice(0, 140).replace(/\s+\S*$/, '')}…
              </li>
            ))}
          </ul>
        </section>
      )}
      <div id="brief-end" aria-hidden="true" />
    </div>
  )
}
