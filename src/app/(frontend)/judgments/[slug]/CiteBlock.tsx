'use client'

import { useState } from 'react'

export function CiteBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div>
      <p className="cite-text">{text}</p>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 2500)
        }}
      >
        {copied ? 'Copied' : 'Copy citation'}
      </button>
      <span role="status" className="sr-only">
        {copied ? 'Citation copied to clipboard' : ''}
      </span>
    </div>
  )
}
