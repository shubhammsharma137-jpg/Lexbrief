/**
 * LexBrief's own icon set: monoline, 24px grid, 1.5px stroke, square ends and mitred
 * corners to match the square UI (DESIGN.md). Drawn in currentColor. No gavels or
 * scales. Decorative by default; pass `label` when the icon carries meaning alone.
 */
const PATHS = {
  all: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  court: 'M3 9 12 4l9 5z M5.5 9v8 M10 9v8 M14 9v8 M18.5 9v8 M3 17h18 M2 20.5h20',
  // A judge in court dress: the two white bands at the collar.
  judge: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M4.5 20.5c0-4.2 3.3-6.8 7.5-6.8s7.5 2.6 7.5 6.8 M11 14v3.5 M13 14v3.5',
  case: 'M6 3h8l4 4v14H6z M14 3v4h4 M9 11h6 M9 14h6 M9 17h4',
  playlist: 'M4 6h12 M4 10.5h12 M4 15h7 M15 13.5v7l5.5-3.5z',
  topic: 'M7 3h10v18l-5-4-5 4z M10 8h4',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.5 15.5 21 21',
  audio: 'M4.5 15v-3a7.5 7.5 0 0 1 15 0v3 M4.5 14h3v6h-3z M16.5 14h3v6h-3z',
  verified: 'M4 4h16v16H4z M8 12.5l3 3 5-6.5',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3.5V7 M16 3.5V7',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20, label, className }: { name: IconName; size?: number; label?: string; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
