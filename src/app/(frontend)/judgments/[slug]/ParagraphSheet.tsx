'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { paragraphLabel, parseParagraphAnchor, pdfLink } from '@/lib/content/paragraphs'

type Para = { anchor: string; opinionIndex: number; number: number; text: string; page: number | null; pdfUrl: string | null }
type State = { status: 'idle' } | { status: 'loading'; anchor: string } | { status: 'ready'; para: Para } | { status: 'error'; anchor: string }

/**
 * Paragraph links ("#o1-p185") from the brief, search, notes and shared URLs open
 * this sheet with just that paragraph, instead of the page carrying the whole
 * judgment. A phone sees a bottom sheet; wider screens a panel in the middle.
 */
export function ParagraphSheet({ slug, opinionCount }: { slug: string; opinionCount: number }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [state, setState] = useState<State>({ status: 'idle' })

  const open = useCallback(
    async (anchor: string) => {
      if (!parseParagraphAnchor(anchor)) return
      setState({ status: 'loading', anchor })
      if (!dialog.current?.open) dialog.current?.showModal()
      try {
        const res = await fetch(`/api/paragraph?slug=${encodeURIComponent(slug)}&anchor=${anchor}`)
        if (!res.ok) throw new Error(String(res.status))
        setState({ status: 'ready', para: (await res.json()) as Para })
      } catch {
        setState({ status: 'error', anchor })
      }
    },
    [slug],
  )

  useEffect(() => {
    const sync = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1))
      if (parseParagraphAnchor(hash)) void open(hash)
      else if (dialog.current?.open) dialog.current.close()
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [open])

  // Closing drops the hash so the same link can open the sheet again.
  const onClose = () => {
    if (parseParagraphAnchor(window.location.hash.slice(1))) {
      history.replaceState(history.state, '', window.location.pathname + window.location.search)
    }
    setState({ status: 'idle' })
  }

  const anchor = state.status === 'ready' ? state.para.anchor : state.status === 'idle' ? null : state.anchor
  const ref = anchor ? parseParagraphAnchor(anchor) : null
  const label = ref ? paragraphLabel(ref, opinionCount) : ''
  const pdf = state.status === 'ready' ? pdfLink(state.para.pdfUrl, state.para.page) : null

  return (
    <dialog
      ref={dialog}
      className="para-sheet"
      aria-labelledby="para-sheet-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close()
      }}
    >
      <div className="para-sheet-body">
        <header className="para-sheet-head">
          <h2 id="para-sheet-title">{label ? label.charAt(0).toUpperCase() + label.slice(1) : 'Paragraph'}</h2>
          <button type="button" className="link-button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        {state.status === 'loading' && <p className="hint">Loading the paragraph…</p>}
        {state.status === 'error' && (
          <p className="alert-error">This paragraph could not be loaded. Check your connection, or open the PDF.</p>
        )}
        {state.status === 'ready' && (
          <>
            <p className="para-sheet-text">{state.para.text}</p>
            <div className="para-sheet-actions">
              {pdf && (
                <a className="btn btn-secondary" href={pdf} target="_blank" rel="noopener noreferrer">
                  <PdfIcon />
                  {state.para.page ? `Read in the PDF, page ${state.para.page}` : 'Read in the PDF'}
                </a>
              )}
              <a
                className="btn btn-quiet"
                href="#library"
                onClick={() => {
                  const field = document.getElementById('note-anchor') as HTMLInputElement | null
                  if (field) field.value = state.para.anchor
                  dialog.current?.close()
                }}
              >
                Add a note
              </a>
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}

export function PdfIcon() {
  return (
    <svg className="pdf-icon" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <path d="M4 1.5h6.5L14.5 5.5V16.5H4z" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M10.5 1.5v4h4" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <text x="9.2" y="13.4" textAnchor="middle" fontSize="4.6" fontWeight="700" fill="currentColor" fontFamily="system-ui, sans-serif">
        PDF
      </text>
    </svg>
  )
}
