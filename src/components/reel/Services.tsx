/* eslint-disable @next/next/no-img-element -- decorative console screenshots, sized by CSS */
'use client'

import { useEffect, useRef, useState } from 'react'
import { reelServices, reelStatement, reelBuild, reelBuildLabel } from '@/data/reel'
import { gsap, reduced, Arrow, Go, TextLink, useReveal } from './kit'
import { Marked } from './Mark'

const TINTS = ['#eef6c8', '#e6e4f7', '#dcefe9', '#f6e8dc', '#e2ecf7', '#f1e5f0', '#e9efd9']

export function Services() {
  const head = useReveal<HTMLDivElement>({ selector: '.rl-rv' })
  const list = useRef<HTMLDivElement>(null)
  const disc = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover ?? active

  // Scroll picks the row nearest the middle of the screen; hover overrides it.
  useEffect(() => {
    const el = list.current
    if (!el) return
    const rows = Array.from(el.querySelectorAll<HTMLElement>('.rl-row'))
    // Percentage root margins depend on viewport width, so use the actual
    // vertical midpoint even on ultrawide displays.
    const center = () => {
      const y = window.innerHeight / 2
      const bounds = el.getBoundingClientRect()
      if (bounds.top > window.innerHeight || bounds.bottom < 0) return
      const i = rows.findIndex(row => row.getBoundingClientRect().bottom >= y)
      setActive(i < 0 ? rows.length - 1 : i)
    }
    center()
    window.addEventListener('scroll', center, { passive: true })
    window.addEventListener('resize', center)
    return () => {
      window.removeEventListener('scroll', center)
      window.removeEventListener('resize', center)
    }
  }, [])

  // the lime "View" disc follows the cursor over the rows
  useEffect(() => {
    const el = list.current
    const dc = disc.current
    if (!el || !dc || reduced()) return
    const dx = gsap.quickTo(dc, 'x', { duration: 0.25, ease: 'power3' })
    const dy = gsap.quickTo(dc, 'y', { duration: 0.25, ease: 'power3' })
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      dx(e.clientX - r.left)
      dy(e.clientY - r.top)
    }
    el.addEventListener('pointermove', move)
    return () => el.removeEventListener('pointermove', move)
  }, [])

  const cur = reelServices[shown]
  return (
    <section className="rl-services" id="features">
      <div className="rl-statement" ref={head}>
        <h2 className="rl-h2 rl-statement__h rl-rv">
          {reelStatement.lines[0].replace(/One process\.$/, '')}
          <Marked kind="circle">One process.</Marked>
          <br />
          {reelStatement.lines[1]}
        </h2>
        <div className="rl-statement__aside rl-rv">
          <p>{reelStatement.aside}</p>
          <TextLink href={reelStatement.link.href} label={reelStatement.link.label} />
        </div>
      </div>

      <div className="rl-feat">
        <div className={`rl-rows${hover !== null ? ' has-hot' : ''}`} ref={list} onPointerLeave={() => setHover(null)}>
          {reelServices.map((s, i) => (
            <Go
              key={s.title}
              href={s.href}
              className={`rl-row${shown === i ? ' is-hot' : ''}`}
              onPointerEnter={e => { if (e.pointerType !== 'touch') setHover(i) }}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            >
              <span className="rl-row__n rl-fig">{String(i + 1).padStart(2, '0')}</span>
              <span className="rl-row__name">
                <span className="rl-row__title">{s.title}</span>
                <span className="rl-row__sub">{s.sub}</span>
              </span>
              <span className="rl-row__body">
                <span className="rl-row__inner">
                <span>{s.body}</span>
                <span className="rl-row__tags">
                  {s.tags.map((t) => (
                    <span key={t} className="rl-tag">
                      {t}
                    </span>
                  ))}
                  {s.hot && <span className="rl-tag rl-tag--lime">{s.hot}</span>}
                </span>
                <img src={s.shot} alt="" loading="lazy" className="rl-row__shot" />
                </span>
              </span>
              <span className="rl-row__go">
                <Arrow />
              </span>
            </Go>
          ))}
          <div className="rl-disc" ref={disc} aria-hidden="true">
            View
          </div>
        </div>

        <aside className="rl-stage" aria-hidden="true" style={{ ['--tint' as string]: TINTS[shown % TINTS.length] }}>
          <div className="rl-stage__inner">
            <span className="rl-stage__progress" style={{ transform: `scaleX(${(shown + 1) / reelServices.length})` }} />
            <div className="rl-stage__head">
              <span className="rl-fig">
                {String(shown + 1).padStart(2, '0')} / {String(reelServices.length).padStart(2, '0')}
              </span>
              <span className="rl-stage__title">{cur.title}</span>
            </div>
            <div className="rl-stage__screen" data-tilt>
              {reelServices.map((s, i) => (
                <img key={s.title} src={s.shot} alt="" loading="lazy" className={shown === i ? 'is-on' : ''} />
              ))}
            </div>
            <div className="rl-stage__chips">
              {cur.tags.map((t) => (
                <span key={t} className="rl-tag rl-tag--paper">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <div className="rl-build">
        <span className="rl-meta">{reelBuildLabel}</span>
        <ul className="rl-build__list">
          {reelBuild.map((b) => (
            <li key={b} className="rl-build__i">
              {b}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
