/**
 * Line drawings of court buildings, in the icon set's style (ink lines, no fill,
 * symmetrical about the centre line x = 120). Each court gets its own drawing by
 * slug; any other court gets the generic colonnaded front.
 */
const W = 240
const H = 120

/** Mirror a list of x positions about the centre, for symmetrical windows and columns. */
const mirror = (xs: number[], width = 0) => [...xs, ...xs.map((x) => W - x - width)]

function SupremeCourtOfIndia() {
  // The New Delhi building: a domed central block with a colonnade, two long wings, wide steps.
  return (
    <>
      <path d="M8 110H232" />
      <path d="M66 110v-6h108v6 M76 104v-5h88v5" />
      <path d="M84 99V66h72v33 M80 60h80v6H80z" />
      {mirror([92, 103, 114]).map((x) => (
        <path key={x} d={`M${x} 66v33`} />
      ))}
      <path d="M100 60V45h40v15 M100 45a20 17 0 0 1 40 0 M120 28v-9 M117 19h6" />
      <path d="M22 99V74h62 M156 74h62v25 M18 70h66v4 M156 70h66v4" />
      {mirror([30, 43, 56, 69], 6).map((x) => (
        <path key={x} d={`M${x} 80h6v11h-6z`} />
      ))}
      <path d="M22 99h62 M156 99h62" />
    </>
  )
}

function GenericCourt() {
  // A classical court front: steps, six columns, entablature and pediment.
  return (
    <>
      <path d="M8 110H232" />
      <path d="M52 110v-6h136v6 M60 104v-5h120v5" />
      <path d="M64 99V58h112v41" />
      {mirror([74, 92, 110]).map((x) => (
        <path key={x} d={`M${x} 62v37`} />
      ))}
      <path d="M58 58h124 M58 52h124v6H58z M58 52 120 24l62 28" />
      <path d="M110 40h20" />
    </>
  )
}

const DRAWINGS: Record<string, () => React.JSX.Element> = {
  'supreme-court-of-india': SupremeCourtOfIndia,
}

export function CourtDrawing({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const Drawing = DRAWINGS[slug] ?? GenericCourt
  return (
    <svg
      className={className ? `court-drawing ${className}` : 'court-drawing'}
      viewBox={`0 0 ${W} ${H}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      role="img"
      aria-label={`Line drawing of the ${name} building`}
    >
      <Drawing />
    </svg>
  )
}
