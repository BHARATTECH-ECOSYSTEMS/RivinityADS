import type { ReactNode } from 'react'
import { Footer } from '@/components/landing/Footer'
import { Navbar } from '@/components/landing/Navbar'
import { editorialFontVariables } from '@/components/landing-v2/fonts'

export function PublicPageShell({ children }: { children: ReactNode }) {
  return (
    <div
      className={`ra-landing ${editorialFontVariables} min-h-screen bg-[var(--ra-bg)] text-[var(--ra-ink)]`}
    >
      <Navbar />
      <main>{children}</main>
      <Footer />
    </div>
  )
}
