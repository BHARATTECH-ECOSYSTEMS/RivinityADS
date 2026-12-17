'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger)
export { gsap, ScrollTrigger }

export const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** RivinityADS arch mark (same drawing as the console's navbar). */
export function Logo({ className = '', size = 22 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M7 32V16.5C7 9.6 12.6 4 19.5 4S32 9.6 32 16.5V32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M14 32V17.5a5.5 5.5 0 0 1 11 0V32M20 24l8 8"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Arrow({ className = '', diag = false }: { className?: string; diag?: boolean }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d={diag ? 'M4.5 11.5l7-7M5.5 4.5h6v6' : 'M2.5 8h11M9 3.5L13.5 8 9 12.5'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Internal routes go through next/link; in-page hashes stay plain anchors (Lenis glides to them). */
export function Go({ href, className, children, ...rest }: React.ComponentProps<'a'> & { href: string }) {
  if (href.startsWith('/'))
    return (
      <Link href={href} className={className} {...rest}>
        {children}
      </Link>
    )
  return (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  )
}

/** Lime pill + lime circle arrow, the reel's main button pair. It leans
 *  toward the cursor a little (magnetic), and springs back on leave. */
export function LimeButton({ href, label, small = false }: { href: string; label: string; small?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || reduced() || window.matchMedia('(hover: none)').matches) return
    const pill = el.querySelector<HTMLElement>('.rl-lime__pill')
    const dot = el.querySelector<HTMLElement>('.rl-lime__dot')
    if (!pill || !dot) return
    const px = gsap.quickTo(pill, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.6)' })
    const py = gsap.quickTo(pill, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.6)' })
    const dx = gsap.quickTo(dot, 'x', { duration: 0.7, ease: 'elastic.out(1, 0.5)' })
    const dy = gsap.quickTo(dot, 'y', { duration: 0.7, ease: 'elastic.out(1, 0.5)' })
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - (r.left + r.width / 2)) / r.width
      const y = (e.clientY - (r.top + r.height / 2)) / r.height
      px(x * 8)
      py(y * 6)
      dx(x * 14)
      dy(y * 10)
    }
    const leave = () => {
      px(0)
      py(0)
      dx(0)
      dy(0)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [])
  return (
    <span className="rl-mag" ref={ref}>
      <Go href={href} className={`rl-lime${small ? ' rl-lime--sm' : ''}`}>
        <span className="rl-lime__pill">{label}</span>
        <span className="rl-lime__dot">
          <Arrow />
        </span>
      </Go>
    </span>
  )
}

export function TextLink({ href, label, className = '' }: { href: string; label: string; className?: string }) {
  return (
    <Go href={href} className={`rl-tlink ${className}`}>
      {label}
    </Go>
  )
}

/**
 * Typewriter that deletes and retypes the last word, like the reel's
 * "to Launch. / to Website. / to App." swap. Starts once `start` is true.
 */
export function useTyper(words: readonly string[], { start = true, hold = 2200, type = 85, erase = 45 } = {}) {
  const [text, setText] = useState(words[0])
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    if (!start || reduced() || words.length < 2) return
    let i = 0
    let t: ReturnType<typeof setTimeout>
    let alive = true
    const run = () => {
      const cur = words[i % words.length]
      const next = words[(i + 1) % words.length]
      let n = cur.length
      setTyping(true)
      const del = () => {
        if (!alive) return
        n -= 1
        setText(cur.slice(0, Math.max(0, n)))
        if (n > 0) t = setTimeout(del, erase)
        else {
          let k = 0
          const add = () => {
            if (!alive) return
            k += 1
            setText(next.slice(0, k))
            if (k < next.length) t = setTimeout(add, type)
            else {
              setTyping(false)
              i += 1
              t = setTimeout(run, hold)
            }
          }
          t = setTimeout(add, 180)
        }
      }
      del()
    }
    t = setTimeout(run, hold)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [start, words, hold, type, erase])
  return { text, typing }
}

/** Fade-and-rise reveal when the element enters, springy ease. */
export function useReveal<T extends HTMLElement>(opts: { y?: number; delay?: number; stagger?: number; selector?: string } = {}) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    const targets = opts.selector ? el.querySelectorAll(opts.selector) : [el]
    const ctx = gsap.context(() => {
      gsap.from(targets, {
        y: opts.y ?? 28,
        opacity: 0,
        duration: 1.1,
        delay: opts.delay ?? 0,
        stagger: opts.stagger ?? 0.08,
        ease: 'elastic.out(1, 0.85)',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      })
    }, el)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return ref
}

/**
 * Scroll-scrubbed word fill: words go from faint to ink as the block passes
 * through the viewport (reel: "Launching is just the beginning...").
 */
export function useWordFill<T extends HTMLElement>(start = 'top 80%', end = 'bottom 45%') {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const words = el.querySelectorAll<HTMLElement>('.rl-w')
    if (reduced()) {
      words.forEach((w) => (w.style.opacity = '1'))
      return
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { opacity: 0.16, filter: 'blur(3px)' },
        {
          opacity: 1,
          filter: 'blur(0px)',
          stagger: 0.12,
          ease: 'none',
          scrollTrigger: { trigger: el, start, end, scrub: 0.6 },
        },
      )
    }, el)
    return () => ctx.revert()
  }, [start, end])
  return ref
}

export function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <span key={i} className="rl-w">
          {w}{' '}
        </span>
      ))}
    </>
  )
}
