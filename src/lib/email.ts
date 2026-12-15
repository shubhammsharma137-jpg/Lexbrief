/**
 * Staff alerts by email through Resend (RESEND_API_KEY, EMAIL_FROM). Without a key, or
 * without a recipient, the message goes to the server log so nothing is lost.
 */
export type Email = { to: string | null; subject: string; text: string }

export async function sendEmail({ to, subject, text }: Email, f: typeof fetch = fetch): Promise<'sent' | 'logged'> {
  const key = process.env.RESEND_API_KEY
  if (!key || !to) {
    console.warn(`[email not sent: ${!key ? 'no RESEND_API_KEY' : 'no recipient'}] ${subject}\n${text}`)
    return 'logged'
  }
  const res = await f('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || 'LexBrief <onboarding@resend.dev>', to: [to], subject, text }),
  })
  if (!res.ok) {
    console.error(`[email failed ${res.status}] ${subject}`)
    return 'logged'
  }
  return 'sent'
}
