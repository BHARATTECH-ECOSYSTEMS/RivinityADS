'use client'

import { MoodDoodle } from './MoodDoodle'

import { reelAfter } from '@/data/reel'
import { useEffect, useRef } from 'react'
import { Logo, gsap, reduced, useWordFill, Words } from './kit'
import { Marked } from './Mark'

const PEOPLE = [
  [18, 22],
  [36, 12],
  [56, 18],
  [74, 10],
  [86, 24],
  [44, 34],
  [64, 32],
]

const INITIALS = ['AK', 'RS', 'PM', 'NJ', 'SV', 'DT', 'MB']

export function After() {
  const fill = useWordFill<HTMLParagraphElement>('top 85%', 'bottom 50%')
  const cards = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const grid = cards.current
    if (!grid || reduced()) return
    const mm = gsap.matchMedia()
    mm.add('(min-width: 761px)', () => {
      gsap.from(grid.children, {
        xPercent: i => i ? -36 : 36, rotation: i => i ? 7 : -7,
        yPercent: 13, scale: 0.88, ease: 'power2.out',
        scrollTrigger: { trigger: grid, start: 'top bottom', end: 'top 38%', scrub: 0.5 },
      })
    })
    return () => mm.revert()
  }, [])
  return (
    <section className="rl-after">
      <p className="rl-after__words" ref={fill}>
        <MoodDoodle mood="focused" className="rl-spark" /> <Words text={reelAfter.words} />
      </p>
      <div className="rl-after__grid" ref={cards}>
        <article className="rl-after__card">
          <div className="rl-after__vis rl-care">
            <div className="rl-care__stack">
              <div className="rl-care__col">
                {[...reelAfter.left.rows, ...reelAfter.left.rows].map(([name, state], i) => (
                  <span key={i} className="rl-care__row">
                    <span className="rl-care__tick">
                      <svg width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <path d="M2.5 6.2 5 8.6l4.6-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className="rl-care__name">{name}</span>
                    <span className="rl-care__state">{state}</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="rl-care__band">
              <Logo size={14} /> RIVINITY
            </div>
          </div>
          <h3>
            {reelAfter.left.title[0]}
            <br />
            <Marked>{reelAfter.left.title[1]}</Marked>
          </h3>
          <p>{reelAfter.left.body}</p>
        </article>
        <article className="rl-after__card">
          <div className="rl-after__vis rl-funnel">
            <svg className="rl-funnel__shape" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 0h300c-40 60-100 90-118 140v60h-64v-60C100 90 40 60 0 0Z" />
            </svg>
            {PEOPLE.map(([x, y], i) => (
              <span key={i} className="rl-funnel__p" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.55}s`, ['--x' as string]: x, ['--y' as string]: y }}>
                {INITIALS[i]}
              </span>
            ))}
            <span className="rl-funnel__hub">
              <Logo size={18} />
            </span>
            <span className="rl-funnel__chip">{reelAfter.right.chip}</span>
            <span className="rl-funnel__chip rl-funnel__chip--2">{reelAfter.right.chip}</span>
          </div>
          <h3>{reelAfter.right.title}</h3>
          <p>{reelAfter.right.body}</p>
        </article>
      </div>
      <ul className="rl-build rl-build--after rl-build__list">
        {reelAfter.tags.map((t) => (
          <li key={t} className="rl-build__i">
            {t}
          </li>
        ))}
      </ul>
    </section>
  )
}
