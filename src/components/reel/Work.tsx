/* eslint-disable @next/next/no-img-element -- decorative console screenshots, sized by CSS */
'use client'

import { MoodDoodle } from './MoodDoodle'

import { reelWork } from '@/data/reel'
import { useEffect, useRef } from 'react'
import { gsap, reduced, Arrow, Go, TextLink, useReveal } from './kit'
import { Marked } from './Mark'

export function Work() {
  const head = useReveal<HTMLDivElement>({ selector: '.rl-rv' })
  const grid = useRef<HTMLDivElement>(null)
  // the screens rise out of each folder as it comes up the page
  useEffect(() => {
    const el = grid.current
    if (!el || reduced()) return
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>('.rl-folder').forEach((f) => {
        gsap.fromTo(
          f.querySelector('.rl-folder__shots'),
          { yPercent: 48, scale: 0.76, rotation: -6 },
          { yPercent: 0, scale: 1, rotation: 0, ease: 'none', scrollTrigger: { trigger: f, start: 'top 95%', end: 'top 35%', scrub: 0.6 } },
        )
      })
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <section className="rl-work" id="work">
      <div className="rl-work__head" ref={head}>
        <div className="rl-rv">
          <h2 className="rl-h2">
            {reelWork.title[0]} <MoodDoodle mood="delighted" className="rl-spark" />
            <br />
            <Marked>{reelWork.title[1]}</Marked>
          </h2>
        </div>
        <div className="rl-work__aside rl-rv">
          <p>{reelWork.aside}</p>
          <TextLink href={reelWork.asideLink.href} label={reelWork.asideLink.label} />
        </div>
      </div>
      <div className="rl-work__grid" ref={grid}>
        {reelWork.cards.map((c) => (
          <Go key={c.title} href={c.href} className={`rl-folder rl-folder--${c.tone}`} data-tilt>
            <div className="rl-folder__back" />
            <div className="rl-folder__shots" aria-hidden="true">
              {c.shots.map((s, i) => (
                <img key={s} src={s} alt="" loading="lazy" className={`rl-folder__shot rl-folder__shot--${i}`} />
              ))}
            </div>
            <div className="rl-folder__front">
              <div>
                <p className="rl-folder__title">{c.title}</p>
                <p className="rl-folder__sub">{c.sub}</p>
              </div>
              <div className="rl-folder__foot">
                <span className="rl-meta">{c.year}</span>
                <span className="rl-folder__go">
                  <Arrow diag />
                </span>
              </div>
            </div>
          </Go>
        ))}
      </div>
    </section>
  )
}
