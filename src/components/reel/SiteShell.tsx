'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Lenis from 'lenis'
import { usePathname } from 'next/navigation'
import { gsap, ScrollTrigger, reduced, Go } from './kit'
import { Nav } from './Nav'
import { Footer } from './Footer'
import './reel.css'
import './site.css'

declare global {
  interface Window {
    __lenis?: Lenis
  }
}

/**
 * The public site's frame: Lenis smooth scroll (driven by GSAP's ticker so
 * every ScrollTrigger scrub stays in step), the floating pill nav, the
 * footer and the support button.
 */
export function SiteShell({
  children,
  className = '',
  footer = true,
  ready,
}: {
  children: ReactNode
  className?: string
  footer?: boolean
  /** controlled by the home loader; inner pages play the entrance on mount */
  ready?: boolean
}) {
  const path = usePathname()
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 60)
    return () => clearTimeout(t)
  }, [])
  const isReady = ready ?? mounted

  useEffect(() => {
    if (reduced()) return
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, anchors: { offset: -90 } })
    window.__lenis = lenis
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (t: number) => lenis.raf(t * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
      delete window.__lenis
    }
  }, [])

  // headings wipe up line by line as they enter (CSS does the motion)
  useEffect(() => {
    const heads = Array.from(document.querySelectorAll<HTMLElement>('.rl-h2'))
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in')
            io.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -12% 0px' },
    )
    heads.forEach((h) => io.observe(h))
    return () => io.disconnect()
  }, [path])

  // screens marked data-tilt lean toward the pointer
  useEffect(() => {
    if (reduced() || window.matchMedia('(hover: none)').matches) return
    let cur: HTMLElement | null = null
    const move = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tilt]')
      if (cur && cur !== el) {
        cur.style.setProperty('--rx', '0deg')
        cur.style.setProperty('--ry', '0deg')
      }
      cur = el
      if (!el) return
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      el.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  // a new page starts at the top and re-measures its scroll scenes
  useEffect(() => {
    window.__lenis?.scrollTo(0, { immediate: true, force: true })
    const id = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(id)
  }, [path])

  return (
    <div className={`rl rl-site${isReady ? ' rl--ready' : ''} ${className}`}>
      <Nav />
      <main>{children}</main>
      {footer && <Footer />}
      <Go href="/support" className="rl-chat" aria-label="Open support">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 12a8 8 0 1 1 3.3 6.5L4 19.5l1-3.2A7.9 7.9 0 0 1 4 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </Go>
    </div>
  )
}
