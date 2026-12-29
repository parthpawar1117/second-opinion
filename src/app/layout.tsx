import type { Metadata, Viewport } from 'next'
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from 'next/font/google'
import type { ReactNode } from 'react'
import './globals.css'

const body = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'], variable: '--body', display: 'swap' })
const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--display', display: 'swap' })

export const metadata: Metadata = {
  title: 'Second Opinion: do your AIs really agree?',
  description: 'Paste answers from two or three AIs. See if they found the same thing separately, or are all repeating one source.',
}
export const viewport: Viewport = { themeColor: '#e9eff5' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  )
}
