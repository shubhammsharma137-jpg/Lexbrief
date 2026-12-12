export const dynamic = 'force-dynamic'

/**
 * Holding page until the reader UI (T7) lands. Kept static so a fresh,
 * empty database can never break the build (payload issue 6244).
 */
export default function HomePage() {
  return (
    <div className="holding">
      <p className="runhead">
        <span>LexBrief</span>
        <span>Supreme Court of India</span>
      </p>
      <h1>Landmark judgments, briefed and verified.</h1>
      <p>
        The first track, 25 Constitutional Law cases, is being prepared. Each case will have a
        two-minute audio brief, a structured brief checked by a legal reviewer, and the full text
        of the judgment.
      </p>
    </div>
  )
}
