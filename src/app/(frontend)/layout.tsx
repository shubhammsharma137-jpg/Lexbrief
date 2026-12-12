import React from 'react'
import { Hind, Literata } from 'next/font/google'

import './styles.css'

const literata = Literata({
  subsets: ['latin'],
  axes: ['opsz'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-serif',
})

const hind = Hind({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-sans',
})

export const metadata = {
  title: 'LexBrief',
  description:
    'Supreme Court of India judgments with two-minute audio briefs, verified structured briefs and the full text.',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="en-IN" className={`${literata.variable} ${hind.variable}`}>
      <body>
        <main>{children}</main>
      </body>
    </html>
  )
}
