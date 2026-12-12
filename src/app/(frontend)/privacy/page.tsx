export const metadata = { title: 'Privacy' }

export default function PrivacyPage() {
  return (
    <article className="wrap" style={{ maxWidth: '68ch' }}>
      <header className="page-head">
        <p className="eyebrow">About</p>
        <h1>Privacy</h1>
      </header>
      <h2 className="sidehead">What we keep</h2>
      <p>
        Reading LexBrief needs no account. If you sign in, we keep your email address and the cases,
        notes and highlights you save, so you can find them again.
      </p>
      <h2 className="sidehead">Usage events</h2>
      <p>
        With your consent we record first-party events such as &ldquo;played the audio brief&rdquo;
        or &ldquo;opened a key paragraph&rdquo;, to learn whether LexBrief helps students study. We
        record nothing without consent and share nothing with advertisers.
      </p>
      <h2 className="sidehead">Error reports</h2>
      <p>When you report an error, we keep the message and the paragraph it refers to.</p>
    </article>
  )
}
