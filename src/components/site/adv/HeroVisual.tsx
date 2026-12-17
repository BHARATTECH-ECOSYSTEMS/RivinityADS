'use client'

import { useEffect, useRef } from 'react'
import { advHeroCard as D } from '@/data/advertisers'
import { gsap, reduced } from '@/components/reel/kit'
import { NativeUnit, PushUnit, DisplayUnit } from '@/components/reel/Formats'
import './adv-a.css'

/** Hero visual: a drawn campaign card with three live ad units at three depths (no screenshots). */
export function HeroVisual() {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current
    if (!el || reduced()) return
    const ctx = gsap.context(() => {
      // entrance: the card settles first, then the units land one by one
      gsap.from('.adv-hero__card', { y: 36, opacity: 0, duration: 1.1, delay: 0.25, ease: 'expo.out' })
      gsap.from('.adv-hero__card [data-rise]', { y: 12, opacity: 0, duration: 0.8, delay: 0.45, stagger: 0.06, ease: 'expo.out' })
      gsap.from('.adv-hero__bar', { scaleY: 0, duration: 0.9, delay: 0.7, stagger: 0.04, ease: 'expo.out' })
      gsap.from('.adv-hero__float', { y: 40, opacity: 0, scale: 0.92, duration: 1.2, delay: 0.6, stagger: 0.14, ease: 'elastic.out(1, 0.8)' })
      // scroll drift: one trigger, each layer at its own depth
      gsap
        .timeline({ scrollTrigger: { trigger: el, start: 'top 70%', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true } })
        .to('.adv-hero__card', { yPercent: -5, ease: 'none' }, 0)
        .to('.adv-hero__float--a .adv-hero__depth', { yPercent: -45, ease: 'none' }, 0)
        .to('.adv-hero__float--b .adv-hero__depth', { yPercent: -90, ease: 'none' }, 0)
        .to('.adv-hero__float--c .adv-hero__depth', { yPercent: -28, ease: 'none' }, 0)
    }, el)
    return () => ctx.revert()
  }, [])

  return (
    <div className="adv-hero" ref={box}>
      <div className="adv-hero__card" role="group" aria-label={`${D.name}, ${D.note}`}>
        <div className="adv-hero__top" data-rise>
          <div>
            <p className="adv-hero__name">{D.name}</p>
            <p className="adv-hero__note">{D.note}</p>
          </div>
          <span className="adv-status adv-status--ok">{D.status}</span>
        </div>
        <ul className="adv-hero__chips" data-rise>
          {D.cities.map((c) => (
            <li key={c} className="adv-pill" data-tone="green">
              {c}
            </li>
          ))}
          <li className="adv-pill" data-tone="olive">
            {D.radius}
          </li>
        </ul>
        <dl className="adv-hero__stats" data-rise>
          {D.stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
        <div className="adv-hero__budget" data-rise>
          <span className="adv-hero__budget-v">{D.budget}</span>
          <span className="adv-hero__bars" aria-hidden="true">
            {[38, 52, 46, 64, 58, 76, 70, 88, 82, 96].map((h, i) => (
              <i key={i} className="adv-hero__bar" style={{ height: `${h}%` }} />
            ))}
          </span>
        </div>
      </div>
      <div className="adv-hero__float adv-hero__float--a" aria-hidden="true">
        <div className="adv-hero__depth">
          <NativeUnit />
        </div>
      </div>
      <div className="adv-hero__float adv-hero__float--b" aria-hidden="true">
        <div className="adv-hero__depth">
          <PushUnit />
        </div>
      </div>
      <div className="adv-hero__float adv-hero__float--c" aria-hidden="true">
        <div className="adv-hero__depth">
          <DisplayUnit />
        </div>
      </div>
    </div>
  )
}
