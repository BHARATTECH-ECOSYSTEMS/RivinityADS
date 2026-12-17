'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/* Marker doodles: lime marker-pen strokes that draw themselves in when they
   reach the screen. Each is two passes (a full stroke and a thinner one
   offset a hair) so it reads as ink, not as a vector line. */

const PATHS = {
  underline: { vb: '0 0 300 24', d: 'M4 15C60 7 140 5 296 10M30 19c70-5 150-6 230-3' },
  circle: { vb: '0 0 300 120', d: 'M150 8C66 6 8 30 10 62c2 34 74 52 150 50 78-2 132-24 130-56C288 26 214 8 128 14 92 17 58 26 44 34' },
  arrow: { vb: '0 0 140 90', d: 'M8 12c40 2 86 18 108 62M116 74l-2-26M116 74 92 64' },
  star: { vb: '0 0 60 60', d: 'M30 6c1 14 4 20 24 24-20 4-23 10-24 24-1-14-4-20-24-24 20-4 23-10 24-24Z' },
  squiggle: { vb: '0 0 300 30', d: 'M4 18c18-14 30-14 44 0s28 14 44 0 30-14 44 0 28 14 44 0 30-14 44 0 28 14 40 2' },
} as const

export type MarkKind = keyof typeof PATHS

export function Mark({ kind, className = '', tone = 'lime' }: { kind: MarkKind; className?: string; tone?: 'lime' | 'ink' }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add('is-drawn')
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const p = PATHS[kind]
  return (
    <svg ref={ref} className={`rl-mark rl-mark--${kind} rl-mark--${tone} ${className}`} viewBox={p.vb} preserveAspectRatio="none" aria-hidden="true">
      <path d={p.d} pathLength={1} className="rl-mark__a" />
      <path d={p.d} pathLength={1} className="rl-mark__b" transform="translate(1.2 1.4)" />
    </svg>
  )
}

/** Wrap words that carry a marker stroke (underline, circle or squiggle). */
export function Marked({ children, kind = 'underline', tone }: { children: ReactNode; kind?: MarkKind; tone?: 'lime' | 'ink' }) {
  return (
    <span className={`rl-marked rl-marked--${kind}`}>
      {children}
      <Mark kind={kind} tone={tone} />
    </span>
  )
}
