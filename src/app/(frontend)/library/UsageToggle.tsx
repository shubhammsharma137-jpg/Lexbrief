'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { setUsageConsent } from './actions'

export function UsageToggle({ on }: { on: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <p className="aside-text">
      Usage events are <b>{on ? 'on' : 'off'}</b>.{' '}
      <button
        type="button"
        className="link-button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await setUsageConsent(!on)
            router.refresh()
          })
        }
      >
        {on ? 'Turn off and delete what was recorded' : 'Turn on'}
      </button>
    </p>
  )
}
