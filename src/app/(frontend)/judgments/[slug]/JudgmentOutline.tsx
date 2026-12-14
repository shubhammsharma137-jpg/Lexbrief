'use client'

import { useState, type FormEvent } from 'react'

import { pdfLink } from '@/lib/content/paragraphs'
import { PdfIcon } from './ParagraphSheet'

type OpinionRow = { index: number; label: string; paragraphs: number; firstPage: number | null }

/**
 * The Judgment tab: the court's PDF holds the full text, so this tab lists the
 * opinions with where each starts in the PDF, and lets a reader jump straight to
 * one paragraph (which opens the paragraph sheet).
 */
export function JudgmentOutline({ pdf, opinions }: { pdf: string | null; opinions: OpinionRow[] }) {
  const [opinion, setOpinion] = useState(opinions[0]?.index ?? 1)
  const [error, setError] = useState('')
  const max = opinions.find((o) => o.index === opinion)?.paragraphs ?? 0

  const go = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const n = Number(new FormData(e.currentTarget).get('number'))
    if (!Number.isInteger(n) || n < 1 || n > max) {
      setError(`Enter a paragraph number from 1 to ${max}.`)
      return
    }
    setError('')
    window.location.hash = `o${opinion}-p${n}`
  }

  if (opinions.length === 0) return <p className="empty">The text of this judgment is being prepared.</p>

  return (
    <div className="outline">
      {pdf && (
        <p className="outline-lead">
          The full judgment is in the court&rsquo;s PDF.{' '}
          <a href={pdf} target="_blank" rel="noopener noreferrer" className="pdf-link">
            <PdfIcon />
            Open the PDF<span className="sr-only"> (new tab)</span>
          </a>
        </p>
      )}

      <h2 className="sidehead">Opinions</h2>
      <ol className="outline-list">
        {opinions.map((o) => {
          const at = pdfLink(pdf, o.firstPage)
          return (
            <li key={o.index}>
              <span className="outline-label">{o.label}</span>
              <span className="outline-meta tnum">
                {o.paragraphs} {o.paragraphs === 1 ? 'paragraph' : 'paragraphs'}
                {o.firstPage && at && (
                  <>
                    {' · '}
                    <a href={at} target="_blank" rel="noopener noreferrer">
                      from page {o.firstPage}
                    </a>
                  </>
                )}
              </span>
            </li>
          )
        })}
      </ol>

      <form className="outline-jump" onSubmit={go} noValidate>
        <h2 className="sidehead">Go to a paragraph</h2>
        <div className="outline-jump-fields">
          {opinions.length > 1 && (
            <label>
              Opinion
              <select value={opinion} onChange={(e) => setOpinion(Number(e.target.value))}>
                {opinions.map((o) => (
                  <option key={o.index} value={o.index}>
                    {o.index}. {o.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Paragraph
            <input name="number" type="number" inputMode="numeric" min={1} max={max} required aria-describedby="jump-error" />
          </label>
          <button type="submit" className="btn btn-primary">
            Show
          </button>
        </div>
        <p id="jump-error" className="jump-error" aria-live="polite">
          {error}
        </p>
      </form>
    </div>
  )
}
