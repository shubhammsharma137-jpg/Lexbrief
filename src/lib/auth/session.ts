import { headers } from 'next/headers'
import { cache } from 'react'

import { auth } from './server'

export type Reader = { id: string; name: string; email: string; emailVerified: boolean }

/** The signed-in reader for this request, or null. Never a staff user. */
export const getReader = cache(async (): Promise<Reader | null> => {
  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null)
  if (!session) return null
  const { id, name, email, emailVerified } = session.user
  return { id, name, email, emailVerified }
})
