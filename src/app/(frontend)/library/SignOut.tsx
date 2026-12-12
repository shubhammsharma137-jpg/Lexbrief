'use client'

import { useRouter } from 'next/navigation'

import { authClient } from '@/lib/auth/client'

export function SignOut() {
  const router = useRouter()
  return (
    <button
      type="button"
      className="link-button"
      onClick={async () => {
        await authClient.signOut()
        router.replace('/')
        router.refresh()
      }}
    >
      Sign out
    </button>
  )
}
