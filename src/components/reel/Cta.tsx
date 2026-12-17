'use client'

import { useEffect, useRef, useState } from 'react'
import { reelBrandBand, reelCta } from '@/data/reel'
import { gsap, reduced, useTyper, LimeButton, TextLink, Logo } from './kit'
import { StepIcon } from './Doodles'
import { Shader, FLUTED } from './Shader'
import { Mark, Marked } from './Mark'

type CtaData = {
  top: string
  lead: string
  words: string[]
  body: string
  primary: { label: string; href: string }
  secondary: { label: string; href: string }
  pill?: string
}

export function Cta({ data = reelCta, band = true }: { data?: CtaData; band?: boolean }) {
  const sec = useRef<HTMLElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const { text, typing } = useTyper(data.words, { start: seen, hold: 2000 })

  useEffect(() => {
    const el = sec.current
    const c = card.current
    if (!el || !c) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.4 })
    io.observe(c)
    if (reduced()) return () => io.disconnect()
    // the small dark slab under the wordmark grows into the full CTA card
    const ctx = gsap.context(() => {
      gsap.fromTo(
        c,
        { clipPath: 'inset(0% 34% 30% 34% round 36px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 28px)',
          ease: 'none',
          scrollTrigger: { trigger: c, start: 'top 92%', end: 'top 18%', scrub: 0.6 },
        },
      )
      gsap.fromTo(
        c.querySelector('.rl-cta__inner'),
        { opacity: 0, y: 40 },
        { opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: c, start: 'top 55%', end: 'top 20%', scrub: 0.6 } },
      )
if (band) {
      gsap.fromTo('.rl-band__w--l', { xPercent: -28 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '.rl-band', start: 'top 95%', end: 'top 45%', scrub: 0.6 } })
      gsap.fromTo('.rl-band__w--r', { xPercent: 28 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '.rl-band', start: 'top 95%', end: 'top 45%', scrub: 0.6 } })
      gsap.to('.rl-band__logo', { rotation: 360, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'center top', scrub: 1 } })
      }
    }, el)
    return () => {
      io.disconnect()
      ctx.revert()
    }
  }, [band])

  return (
    <section className="rl-ctawrap" ref={sec} id="contact">
      {band && (
      <div className="rl-band" aria-hidden="true">
        <span className="rl-band__w rl-band__w--l">{reelBrandBand.left}</span>
        <span className="rl-band__logo">
          <Logo size={64} />
        </span>
        <span className="rl-band__w rl-band__w--r">{reelBrandBand.right}</span>
        <span className="rl-meta rl-band__sl">{reelBrandBand.subLeft}</span>
        <span className="rl-meta rl-band__sr">{reelBrandBand.subRight}</span>
      </div>
      )}
      <div className="rl-cta" ref={card}>
        <Shader frag={FLUTED} image="/reel/reports.jpg" className="rl-cta__glass" dprCap={1.5} />
        <div className="rl-cta__inner">
          <p className="rl-cta__pill">
            <span className="rl-cta__icons" aria-hidden="true">
              <span><StepIcon name="slot" /></span>
              <span><StepIcon name="code" /></span>
              <span><StepIcon name="cursor" /></span>
            </span>
            {data.pill ?? reelCta.pill}
          </p>
          <h2 className="rl-cta__h">
            <span>{data.top}</span>
            <span>
              {data.lead} <span className="rl-cta__word">
                <Marked kind="squiggle">{text}</Marked>
              </span>
              <span className={`rl-caret rl-caret--lime${typing ? ' is-typing' : ''}`} aria-hidden="true" />
            </span>
          </h2>
          <p className="rl-cta__body">{data.body}</p>
          <div className="rl-cta__btns">
            <LimeButton href={data.primary.href} label={data.primary.label} />
            <TextLink href={data.secondary.href} label={data.secondary.label} className="rl-tlink--light" />
          </div>
        </div>
      </div>
    </section>
  )
}
