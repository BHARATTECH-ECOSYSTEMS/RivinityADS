'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { ArrowUp, ArrowUpRight } from 'lucide-react'
import { gsap } from 'gsap'
import { cn } from '@/lib/utils'
import styles from './MotionFooter.module.css'

type FooterColumn = {
  heading: string
  links: readonly { label: string; href: string }[]
}

type MotionFooterProps = {
  brand: string
  brandLabel: string
  brandDescription: string
  ctaLabel: string
  columns: readonly FooterColumn[]
  copyright: string
  note: string
  navigationLabel: string
}

export function MotionFooter({
  brand,
  brandLabel,
  brandDescription,
  ctaLabel,
  columns,
  copyright,
  note,
  navigationLabel,
}: MotionFooterProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const magneticElements = Array.from(
      wrapper.querySelectorAll<HTMLElement>('[data-magnetic]'),
    )

    const cleanups = magneticElements.map((element) => {
      const handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType === 'touch') return

        const rect = element.getBoundingClientRect()
        const x = event.clientX - rect.left - rect.width / 2
        const y = event.clientY - rect.top - rect.height / 2
        gsap.to(element, {
          x: x * 0.18,
          y: y * 0.18,
          rotateX: -y * 0.035,
          rotateY: x * 0.035,
          scale: 1.04,
          duration: 0.35,
          ease: 'power2.out',
          overwrite: 'auto',
        })
      }

      const handlePointerLeave = () => {
        gsap.to(element, {
          x: 0,
          y: 0,
          rotateX: 0,
          rotateY: 0,
          scale: 1,
          duration: 0.65,
          ease: 'elastic.out(1, 0.35)',
          overwrite: 'auto',
        })
      }

      element.addEventListener('pointermove', handlePointerMove)
      element.addEventListener('pointerleave', handlePointerLeave)
      return () => {
        element.removeEventListener('pointermove', handlePointerMove)
        element.removeEventListener('pointerleave', handlePointerLeave)
        gsap.killTweensOf(element)
      }
    })

    return () => cleanups.forEach((cleanup) => cleanup())
  }, [])

  const marqueeItems = [brandDescription, ...columns.map(({ heading }) => heading)]
  const noteParts = note.split(' · ')

  return (
    <div ref={wrapperRef} className={styles.revealWindow}>
      <footer
        className={cn(
          styles.footer,
          'flex w-full flex-col bg-white text-black',
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/2 z-0 -translate-x-1/2 whitespace-nowrap text-[26vw] font-black leading-[0.75] tracking-[-0.05em] text-black/8 opacity-[0.06]"
        >
          {brand}
        </div>

        <div className={styles.marqueeWindow}>
          <div
            aria-hidden="true"
            className={cn(
              styles.marqueeBand,
              'relative w-full -rotate-1 scale-[1.02] bg-white py-4',
            )}
          >
            <div className={cn(styles.marquee, 'flex w-max text-xs font-bold uppercase tracking-[0.2em] text-black sm:text-sm')}>
              {[...marqueeItems, ...marqueeItems].map((item, index) => (
                <span key={`${item}-${index}`} className="flex items-center gap-10 px-6">
                  {item}
                  <span className="text-black/60">✦</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-center gap-8 px-6 py-16 text-center sm:px-8">
          <div className="max-w-3xl">
            <Link
              href="/"
              aria-label={brandLabel}
              className="inline-flex rounded-sm text-sm font-bold tracking-tight text-black/60 transition-colors hover:bg-black hover:text-[var(--ra-green)] hover:underline hover:decoration-[var(--ra-green)] hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
            >
              {brand}
            </Link>
            <span aria-hidden="true" className="mx-auto mt-5 block h-0.5 w-10 bg-[var(--ra-green)]" />
            <h2 className="mt-5 text-5xl font-semibold leading-[0.95] tracking-[-0.05em] sm:text-7xl lg:text-8xl">
              {ctaLabel}
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-black/60 sm:text-base">
              {brandDescription}
            </p>
          </div>

          <nav
            aria-label={navigationLabel}
            className="flex w-full max-w-4xl flex-wrap items-center justify-center gap-3"
          >
            {columns.flatMap((column) =>
              column.links.map((item) => {
                const primary = item.label === 'Get started'
                return (
                  <Link
                    key={`${column.heading}-${item.href}`}
                    href={item.href}
                    data-magnetic
                    className={cn(
                      'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white',
                      primary
                        ? "relative bg-black text-white after:absolute after:bottom-2 after:left-5 after:right-5 after:h-px after:origin-left after:scale-x-0 after:bg-[var(--ra-green)] after:content-[''] after:transition-transform hover:text-[var(--ra-green)] hover:after:scale-x-100 motion-reduce:after:transition-none"
                        : "relative border border-black bg-white text-black after:absolute after:bottom-2 after:left-5 after:right-5 after:h-px after:origin-left after:scale-x-0 after:bg-[var(--ra-green)] after:content-[''] after:transition-transform hover:bg-black hover:text-[var(--ra-green)] hover:after:scale-x-100 motion-reduce:after:transition-none",
                    )}
                  >
                    {item.label}
                    {primary && <ArrowUpRight size={14} aria-hidden="true" />}
                  </Link>
                )
              }),
            )}
          </nav>
        </div>

        <div className="relative z-20 flex w-full flex-col items-center justify-between gap-4 border-t border-black/12 px-6 py-5 text-center text-xs text-black/60 sm:flex-row sm:px-10 sm:text-left">
          <span>{copyright}</span>
          <span>
            {noteParts[0]?.startsWith('₹') ? (
              <span className="bg-black text-[var(--ra-green)]">{noteParts[0]}</span>
            ) : (
              noteParts[0]
            )}
            {noteParts.slice(1).map((part) => (
              <span key={part}> · {part}</span>
            ))}
          </span>
          <button
            type="button"
            data-magnetic
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="grid size-11 shrink-0 place-items-center rounded-full border border-black bg-white text-black transition-colors hover:bg-black/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            <ArrowUp size={18} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  )
}
