import Link from 'next/link'

/** Extra admin nav entries for LexBrief's own staff views. */
export function NavLinks() {
  return (
    <div style={{ display: 'grid', gap: 6, marginTop: 16 }}>
      <Link href="/admin/review-queue">Review queue</Link>
      <Link href="/admin/usage-report">Usage report</Link>
    </div>
  )
}
