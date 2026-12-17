'use client'

import { useEffect, useRef, useState } from 'react'
import { reelVoices } from '@/data/reel'
import { gsap, reduced, TextLink } from './kit'
import { Mark, Marked } from './Mark'

const MARKS = ['A', 'P', 'Ad']

export function Voices() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hover, setHover] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const quote = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (paused || hover || reduced()) return
    const t = setInterval(() => setI((k) => (k + 1) % reelVoices.items.length), 5200)
    return () => clearInterval(t)
  }, [paused, hover])

  // quote swaps with a soft blur, like the reel
  useEffect(() => {
    if (!quote.current || reduced()) return
    gsap.fromTo(quote.current, { opacity: 0, filter: 'blur(8px)', y: 10 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.8, ease: 'power3.out' })
  }, [i])

  // the card grows in, then smears up and out as you scroll past
  useEffect(() => {
    const el = card.current
    if (!el || reduced()) return
    const ctx = gsap.context(() => {
      gsap.fromTo(el, { scale: 0.9, borderRadius: 48 }, { scale: 1, borderRadius: 28, ease: 'none', scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 35%', scrub: 0.6 } })
    }, el)
    return () => ctx.revert()
  }, [])

  const cur = reelVoices.items[i]
  return (
    <section
      className="rl-voices"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="rl-voices__card" ref={card}>
        <div className="rl-voices__text">
        <div className="rl-voices__q" ref={quote} aria-live="polite">
          <Mark kind="star" className="rl-voices__star" />
          <span className="rl-voices__mark" aria-hidden="true">“</span>
          <blockquote>{cur.quote}</blockquote>
          <span className="rl-voices__mark rl-voices__mark--end" aria-hidden="true">”</span>
          <p className="rl-voices__meta">{cur.meta}</p>
        </div>
        <div className="rl-voices__pills" role="tablist" aria-label="Choose a console">
          <button type="button" className="rl-voices__nav" aria-label="Previous" onClick={() => setI((k) => (k + reelVoices.items.length - 1) % reelVoices.items.length)}>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {reelVoices.items.map((v, k) => (
            <button
              key={v.role}
              type="button"
              role="tab"
              aria-selected={k === i}
              className={`rl-voices__pill${k === i ? ' is-on' : ''}`}
              onClick={() => setI(k)}
            >
              <span className="rl-voices__av">{MARKS[k]}</span>
              <span className="rl-voices__name">{v.role}</span>
            </button>
          ))}
        </div>
        <div className="rl-voices__foot">
          <TextLink href={cur.href} label={reelVoices.link} className="rl-tlink--lime" />
          <button type="button" className="rl-pause rl-pause--dark" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? 'Play' : 'Pause'}
          </button>
        </div>
        </div>
        <div className="rl-voices__screen" aria-hidden="true">
          {reelVoices.items.map((v, k) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={v.role} src={v.shot} alt="" loading="lazy" className={k === i ? 'is-on' : ''} />
          ))}
        </div>
      </div>
    </section>
  )
}
