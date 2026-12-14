import { Hind, Noto_Sans } from 'next/font/google'
import type { ReactNode } from 'react'

const head = Hind({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap' })
const read = Noto_Sans({ subsets: ['latin'], weight: ['400', '600'], display: 'swap' })

/** The reader site's two sans faces, self-hosted by next/font, for the admin too. */
export function AdminFonts({ children }: { children?: ReactNode }) {
  return (
    <>
      <style>{`:root{--lb-head:${head.style.fontFamily};--lb-read:${read.style.fontFamily};}`}</style>
      {children}
    </>
  )
}
