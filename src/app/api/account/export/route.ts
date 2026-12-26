import { auth } from '@/lib/auth/server'
import { exportReaderData } from '@/lib/account'

export const dynamic = 'force-dynamic'

/** "Download my data": the signed-in reader's own data as a JSON file. */
export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null)
  if (!session) return Response.json({ error: 'Sign in to download your data.' }, { status: 401 })
  const data = await exportReaderData(session.user.id)
  if (!data) return Response.json({ error: 'No account found.' }, { status: 404 })
  const day = data.exportedAt.slice(0, 10)
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="lexbrief-my-data-${day}.json"`,
      'cache-control': 'no-store',
    },
  })
}
