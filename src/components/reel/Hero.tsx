'use client'

import { MoodDoodle } from './MoodDoodle'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { reelHero } from '@/data/reel'
import { gsap, reduced, useTyper, LimeButton, TextLink } from './kit'
import { Formats } from './Formats'
import { Mark } from './Mark'
import { DeviceShot } from './PhotoMock'

const SCENES = ['#2a2440', '#d9d4cc', '#1d2a2a', '#e8e6e1', '#c9b8a3', '#323238', '#dfe5e2', '#2b2f45', '#ecebe7']

export function Hero({ ready }: { ready: boolean }) {
  const { text, typing } = useTyper(reelHero.words, { start: ready, hold: 2300 })
  const fan = useRef<HTMLDivElement>(null)

  // Lay the cards on a shallow arc. Intro: three cards stacked in the middle
  // open out into the full fanned row (reel 0:02-0:05).
  useEffect(() => {
    const el = fan.current
    if (!el) return
    const cards = Array.from(el.querySelectorAll<HTMLElement>('.rl-fan__slot'))
    const mid = (cards.length - 1) / 2
    const place = (k: number) => {
      const w = el.clientWidth
      const cw = cards[0].offsetWidth
      const gap = Math.min(cw * 1.04, (w - cw) / (cards.length - 1) + cw * 0.08)
      return cards.map((_, i) => {
        const o = i - mid
        return {
          x: o * gap * k,
          rotationY: -o * 3 * k,
          rotation: o * 3.3 * k,
          z: -Math.abs(o) * 34 * k,
          y: (o * o * cw * 0.022 - 9) * k,
          opacity: Math.abs(o) > 3.5 ? 0.55 : 1,
          filter: `blur(${Math.abs(o) > 3.5 ? 2.5 : 0}px)`,
        }
      })
    }
    const setAll = (k: number) => place(k).forEach((p, i) => gsap.set(cards[i], p))
    if (reduced()) {
      const resize = () => setAll(1)
      resize()
      window.addEventListener('resize', resize)
      return () => window.removeEventListener('resize', resize)
    }
    // start clustered
    const start = place(0.34)
    cards.forEach((c, i) => {
      const o = Math.abs(i - mid)
      gsap.set(c, { ...start[i], opacity: o > 1 ? 0 : 1, scale: o > 1 ? 0.9 : 1 })
    })
    if (!ready) return
    const end = place(1)
    const tl = gsap.timeline({ delay: 0.5 })
    cards.forEach((c, i) => {
      tl.to(c, { ...end[i], scale: 1, duration: 1.5, ease: 'expo.inOut' }, Math.abs(i - mid) * 0.05)
    })
    // Keep scroll transforms on a separate layer from the entrance.
    const st = gsap.timeline({
      scrollTrigger: { trigger: el, start: 'top 33%', end: 'bottom top', scrub: 0.45 },
    })
      .to(el, { scale: 0.84, rotationX: 11, yPercent: -8, ease: 'none' })
      .to(el, { '--gather': 1, ease: 'none' }, 0)
    const onResize = () => {
      tl.progress(1)
      setAll(1)
    }
    window.addEventListener('resize', onResize)
    return () => {
      tl.kill()
      st.scrollTrigger?.kill()
      st.kill()
      window.removeEventListener('resize', onResize)
    }
  }, [ready])

  const [from, ...idea] = reelHero.lead.split(' ')

  // The second line is centred, so a typed word that changes width would make
  // the whole line jump a few px per letter. Instead the word box keeps the
  // widest word's width, and the line slides (transform only) to stay centred
  // while the highlight stretches with scaleX. CSS transitions retarget on
  // every letter, so the steps blend into one glide.
  const glide = useRef<HTMLSpanElement>(null)
  const wbox = useRef<HTMLSpanElement>(null)
  const wtext = useRef<HTMLSpanElement>(null)
  const hl = useRef<HTMLSpanElement>(null)
  const maxW = useRef(0)
  const fit = () => {
    const g = glide.current
    const t = wtext.current
    const h = hl.current
    if (!g || !t || !h || !maxW.current) return
    const w = t.offsetWidth
    g.style.transform = `translateX(${((maxW.current - w) / 2).toFixed(1)}px)`
    h.style.transform = `scaleX(${Math.max(0.12, w / maxW.current).toFixed(4)})`
  }
  useEffect(() => {
    const b = wbox.current
    const t = wtext.current
    if (!b || !t) return
    const measure = () => {
      // same font as the word, off-screen; widest word sets the box
      const m = t.cloneNode() as HTMLSpanElement
      m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-9999px'
      b.appendChild(m)
      maxW.current = Math.max(...reelHero.words.map((w) => ((m.textContent = w), m.offsetWidth)))
      m.remove()
      b.style.width = `${maxW.current}px`
      fit()
    }
    measure()
    document.fonts?.ready.then(measure)
    const ro = new ResizeObserver(measure)
    ro.observe(b.parentElement as HTMLElement)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(fit, [text])

  const word = text
  return (
    <section className="rl-hero" id="top">
      <h1 className="rl-hero__title">
        <span className="rl-hero__line">{from} <MoodDoodle mood="curious" className="rl-spark" /> {idea.join(' ')}</span>
        <span className="rl-hero__line">
          <span className="rl-hero__glide" ref={glide}>
            {reelHero.to}{' '}
            <span className="rl-hero__word" ref={wbox}>
              <span className="rl-hero__hl" ref={hl} aria-hidden="true" />
              <span className="rl-hero__wtext" ref={wtext}>{word}</span>
              <span className={`rl-caret${typing ? ' is-typing' : ''}`} aria-hidden="true" />
            </span>
          </span>
        </span>
        <span className="sr-only">{reelHero.words.join(' ')}</span>
      </h1>

      <div className="rl-fan" ref={fan} aria-hidden="true">
        {reelHero.shots.map((s, i) => (
          <div key={i} className="rl-fan__slot" style={{ ['--scene' as string]: SCENES[i % SCENES.length], ['--offset' as string]: i - (reelHero.shots.length - 1) / 2 }}>
            <div className="rl-fan__card">
              <DeviceShot kind={s.kind} src={s.src} i={i} eager />
            </div>
          </div>
        ))}
      </div>

      <p className="rl-hero__body">{reelHero.body}</p>
      <div className="rl-hero__cta">
        <Mark kind="arrow" className="rl-cta-arrow" />
        <LimeButton href={reelHero.primary.href} label={reelHero.primary.label} />
        <TextLink href={reelHero.secondary.href} label={reelHero.secondary.label} />
      </div>

      <Formats label={reelHero.stripLabel} />
    </section>
  )
}
