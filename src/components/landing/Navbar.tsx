'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Menu, X } from 'lucide-react'
import { landingNav } from '@/data/landing'

const GLASS =
  'border border-black/8 backdrop-blur-xl backdrop-saturate-150 shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

// "/#estimator" -> "estimator". Links to other pages (no "#") are ignored.
const sectionIds = landingNav.links
  .filter((item) => item.href.startsWith('/#'))
  .map((item) => item.href.slice(2))

export function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)

  // Slightly more opaque once the page moves under the bar.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Highlight the section the reader is currently in.
  useEffect(() => {
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null)
    if (elements.length === 0) return

    const crossing = new Set<HTMLElement>()
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) crossing.add(entry.target as HTMLElement)
          else crossing.delete(entry.target as HTMLElement)
        })
        if (crossing.size === 0) return
        // When sections are nested (the estimator sits inside the consoles
        // section), the smaller one is the more specific answer.
        const best = [...crossing].sort(
          (a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height,
        )[0]
        setActive(best.id)
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const isActive = (href: string) => href.startsWith('/#') && href.slice(2) === active

  return (
    <header className="sticky top-4 z-50 px-3 sm:px-6">
      <div
        className={`mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 rounded-full px-4 transition-colors duration-300 sm:px-6 ${GLASS} ${
          scrolled ? 'bg-white' : 'bg-white'
        }`}
      >
        <Link
          href="/"
          aria-label={landingNav.brandLabel}
          className="inline-flex items-center gap-2.5 rounded-full text-sm font-bold tracking-tight text-[var(--ra-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] focus-visible:ring-offset-2"
        >
          <svg aria-hidden="true" className="h-9 w-9" viewBox="0 0 40 40" fill="none">
            <path
              d="M7 32V16.5C7 9.6 12.6 4 19.5 4S32 9.6 32 16.5V32"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M14 32V17.5a5.5 5.5 0 0 1 11 0V32M20 24l8 8"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{landingNav.brand}</span>
        </Link>

        <nav
          aria-label={landingNav.navigationLabel}
          className="hidden items-center gap-1 lg:flex"
        >
          {landingNav.links.map((item) => {
            const current = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? 'location' : undefined}
                onClick={() => item.href.startsWith('/#') && setActive(item.href.slice(2))}
                className={`relative rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] ${
                  current
                    ? 'text-[var(--ra-ink)]'
                    : 'text-[var(--ra-ink-secondary)] hover:text-[var(--ra-ink)]'
                }`}
              >
                {current && (
                  <motion.span
                    layoutId="ra-nav-active"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-black/8"
                  />
                )}
                <span className="relative">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <Link
          href="/campaigns/new"
          className="hidden min-h-11 items-center gap-2 rounded-full bg-black px-5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(0,0,0,0.08)] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] focus-visible:ring-offset-2 lg:inline-flex"
        >
          {landingNav.cta} <ArrowRight size={16} aria-hidden="true" />
        </Link>

        <button
          type="button"
          aria-label={open ? landingNav.closeMenu : landingNav.openMenu}
          aria-expanded={open}
          aria-controls="ra-mobile-navigation"
          onClick={() => setOpen((current) => !current)}
          className="grid size-10 place-items-center rounded-full border border-black/8 bg-white text-[var(--ra-ink)] transition-colors hover:bg-black/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] lg:hidden"
        >
          {open ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="ra-mobile-navigation"
            aria-label={landingNav.mobileNavigationLabel}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`mx-auto mt-2 grid max-w-7xl gap-1 rounded-3xl bg-white p-3 lg:hidden ${GLASS}`}
          >
            {landingNav.links.map((item) => {
              const current = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current ? 'location' : undefined}
                  onClick={() => setOpen(false)}
                  className={`rounded-full px-4 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] ${
                    current
                      ? 'bg-black/8 text-[var(--ra-ink)]'
                      : 'text-[var(--ra-ink)] hover:bg-black/8'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
            <Link
              href="/campaigns/new"
              onClick={() => setOpen(false)}
              className="mt-1 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-bold text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] focus-visible:ring-offset-2"
            >
              {landingNav.cta} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}