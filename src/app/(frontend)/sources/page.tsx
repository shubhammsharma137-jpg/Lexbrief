export const metadata = { title: 'Sources and licence' }

export default function SourcesPage() {
  return (
    <article className="wrap" style={{ maxWidth: '68ch' }}>
      <header className="page-head">
        <p className="eyebrow">About</p>
        <h1>Sources and licence</h1>
      </header>
      <h2 className="sidehead">Judgment text</h2>
      <p>
        Judgment text comes from the Supreme Court of India&rsquo;s published judgments, through the
        AWS Open Data mirror of Indian Supreme Court judgments (CC BY 4.0). Paragraph numbers follow
        the court&rsquo;s own numbering in each opinion.
      </p>
      <h2 className="sidehead">Briefs</h2>
      <p>
        Every brief carries one of two labels. &ldquo;AI draft&rdquo; means a language model wrote it
        and no reviewer has checked it yet. &ldquo;Verified&rdquo; means a legal reviewer read it
        against the judgment and approved it.
      </p>
      <h2 className="sidehead">Not legal advice</h2>
      <p>LexBrief is a study and research aid. Always read the judgment itself before relying on it.</p>
    </article>
  )
}
