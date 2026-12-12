import Link from 'next/link'

import { NOTICE_VERSION } from '@/lib/events'
import { formatDate } from '@/lib/content/format'

export const metadata = { title: 'Privacy' }

export default function PrivacyPage() {
  return (
    <article className="wrap" style={{ maxWidth: '68ch' }}>
      <header className="page-head">
        <p className="eyebrow">About</p>
        <h1>Privacy</h1>
        <p className="standfirst">Notice dated {formatDate(NOTICE_VERSION)}.</p>
      </header>

      <h2 className="sidehead">Reading needs no account</h2>
      <p>
        You can read every brief and judgment without signing in. We set no advertising or tracking cookies, and no
        third-party analytics run on these pages.
      </p>

      <h2 className="sidehead">If you create an account</h2>
      <p>
        We keep your name, your email address and a password hash (or, if you use Google, your Google account id). We
        keep the cases you save and the notes you write, so you can find them again. Only you can see them.
      </p>

      <h2 className="sidehead">Usage events, only if you agree</h2>
      <p>When you first sign in we ask whether we may record a few events, so we can tell whether LexBrief helps:</p>
      <ul>
        <li>that you started a visit;</li>
        <li>that you opened a case brief, or jumped to a paragraph in it;</li>
        <li>how far you listened to an audio brief;</li>
        <li>that you reached the end of a brief.</li>
      </ul>
      <p>
        Each event is stored with your account id, the case and the time. They stay in LexBrief&rsquo;s own database
        and are only read as totals (for example, how many readers came back within a week). If you say no, nothing is
        recorded. You can turn this off in your <Link href="/library">library</Link> at any time, and doing so deletes
        the events already recorded.
      </p>

      <h2 className="sidehead">Error reports</h2>
      <p>When you report an error, we keep the message and the paragraph it refers to, so a reviewer can check it.</p>

      <h2 className="sidehead">Deleting your account</h2>
      <p>Write to us from your account email and we will delete the account, its library and its events.</p>
    </article>
  )
}
