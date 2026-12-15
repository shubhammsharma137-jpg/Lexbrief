import Image from 'next/image'

import type { Portrait } from '@/lib/content/browse'

/**
 * A judge's tile: the portrait when staff have added a licensed one, otherwise the
 * judge's initials. Both are the same square, so a row or grid of judges lines up
 * whether or not each one has a photo.
 */
export function initialsOf(name: string): string {
  // "Y.V. Chandrachud" → "YC", "O. Chinnappa Reddy" → "OR", "Fazl Ali" → "FA"
  const words = name.replace(/\./g, '. ').split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] ?? ''
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

export function JudgeAvatar({ name, portrait, size = 48 }: { name: string; portrait: Portrait | null; size?: 40 | 48 | 64 | 112 }) {
  const style = { width: size, height: size }
  if (portrait) {
    return (
      <span className="judge-avatar judge-avatar-photo" style={style}>
        <Image
          src={portrait.url}
          alt={portrait.alt}
          width={size}
          height={size}
          sizes={`${size}px`}
          // Files in an external bucket are served as they are; LexBrief's own go through the optimiser.
          unoptimized={/^https?:/.test(portrait.url)}
        />
      </span>
    )
  }
  return (
    <span className="judge-avatar" style={{ ...style, fontSize: Math.round(size * 0.36) }} aria-hidden="true">
      {initialsOf(name)}
    </span>
  )
}

const LICENCES: Record<string, string> = {
  'public-domain': 'Public domain',
  cc0: 'CC0',
  'cc-by-4.0': 'CC BY 4.0',
  'cc-by-sa-4.0': 'CC BY-SA 4.0',
  'cc-by-3.0': 'CC BY 3.0',
  'cc-by-sa-3.0': 'CC BY-SA 3.0',
  permission: 'used with permission',
}

/** The credit line a licensed portrait must carry wherever it is shown large. */
export function PortraitCredit({ portrait }: { portrait: Portrait }) {
  return (
    <p className="portrait-credit">
      {portrait.credit}, <a href={portrait.source}>{LICENCES[portrait.licence] ?? portrait.licence}</a>
    </p>
  )
}
