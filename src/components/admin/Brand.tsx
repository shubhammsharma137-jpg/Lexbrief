/** The reader site's wordmark, for the admin login page and header (replaces Payload's). */
export function Logo() {
  return (
    <span className="lb-wordmark">
      Lex<b>Brief</b>
      <span className="lb-wordmark-sub">Staff</span>
    </span>
  )
}

export function Icon() {
  return (
    <span className="lb-wordmark lb-wordmark--small" aria-label="LexBrief">
      Lex<b>Brief</b>
    </span>
  )
}
