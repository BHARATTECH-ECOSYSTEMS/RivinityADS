'use client'

import { useEffect, useRef, useState } from 'react'
import { SiFramer, SiGreensock, SiLeaflet, SiNextdotjs, SiRadixui, SiReact, SiTailwindcss, SiTypescript } from 'react-icons/si'
import { reelFounder } from '@/data/reel'
import { reduced, useTyper, LimeButton, TextLink, Logo } from './kit'
import { Mark, Marked } from './Mark'

const TOOLS = [
  { I: SiNextdotjs, n: 'Next.js' },
  { I: SiReact, n: 'React' },
  { I: SiTypescript, n: 'TypeScript' },
  { I: SiTailwindcss, n: 'Tailwind CSS' },
  { I: SiGreensock, n: 'GSAP' },
  { I: SiFramer, n: 'Motion' },
  { I: SiRadixui, n: 'Radix UI' },
  { I: SiLeaflet, n: 'Leaflet' },
]

/**
 * The lanyard swings like a damped pendulum. Scroll speed pushes it, the
 * pointer can grab and throw it (reel 0:31-0:36).
 */
function useSwing(seen: boolean) {
  const rig = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = rig.current
    if (!el || reduced() || !seen) return
    let a = 0.32 // start pulled to one side so it swings in
    let v = 0
    let lastY = window.scrollY
    let drag: { x: number; a: number } | null = null
    let raf = 0
    const step = () => {
      const y = window.scrollY
      const dy = y - lastY
      lastY = y
      if (!drag) {
        v += -a * 0.018 - v * 0.035 + Math.max(-0.02, Math.min(0.02, dy * 0.0009))
        a += v
      }
      el.style.transform = `rotate(${a}rad)`
      el.style.setProperty('--tilt', `${(-v * 900).toFixed(1)}deg`)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, a }
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      const na = drag.a + (e.clientX - drag.x) * 0.004
      v = na - a
      a = Math.max(-0.9, Math.min(0.9, na))
    }
    const up = () => (drag = null)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [seen])
  return rig
}

export function Founder({ railOn }: { railOn: boolean }) {
  const [seen, setSeen] = useState(false)
  const sec = useRef<HTMLElement>(null)
  const rig = useSwing(seen)
  const { text, typing } = useTyper(['Prakhar', 'building RivinityADS'], { start: seen, hold: 2600 })

  useEffect(() => {
    const el = sec.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <section className={`rl-founder${seen ? ' is-seen' : ''}${railOn ? ' is-rail' : ''}`} id="founder" ref={sec}>
      <div className="rl-founder__copy">
        <h2 className="rl-h2 rl-founder__h">
          {reelFounder.hello}
          <br />
          I&apos;m{' '}
          <span>
            {text}
            <span className={`rl-caret${typing ? ' is-typing' : ''}`} aria-hidden="true" />
          </span>
        </h2>
        <Mark kind="arrow" className="rl-founder__arrow" />
        <p className="rl-founder__role">{reelFounder.role}</p>
        <p className="rl-founder__body">{reelFounder.body}</p>
        <div className="rl-founder__cta">
          <LimeButton href={reelFounder.primary.href} label={reelFounder.primary.label} />
          <TextLink href={reelFounder.secondary.href} label={reelFounder.secondary.label} />
        </div>
        <div className="rl-tools">
          <p className="rl-meta">{reelFounder.toolsLabel}</p>
          <ul>
            {TOOLS.map(({ I, n }) => (
              <li key={n} title={n}>
                <I aria-hidden="true" />
                <span className="sr-only">{n}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rl-lanyard">
        <span className="rl-lanyard__pin" />
        <div className="rl-lanyard__rig" ref={rig}>
          <span className="rl-lanyard__strap" />
          <span className="rl-lanyard__clip">
            <Logo size={12} />
          </span>
          <div className="rl-idcard">
            <div className="rl-idcard__photo" aria-hidden="true">
              <span className="rl-idcard__org">
                <Logo size={16} /> RivinityADS
              </span>
              <span className="rl-idcard__mono">P</span>
              <span className="rl-idcard__holo" />
              <span className="rl-idcard__chip" />
            </div>
            <div className="rl-idcard__meta">
              <span>
                <b>{reelFounder.card.name}</b>
                {reelFounder.card.role}
              </span>
              <span className="rl-fig">{reelFounder.card.id}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
