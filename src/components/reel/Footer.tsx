'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reelFooter, reelHero } from '@/data/reel'
import { Go, Logo } from './kit'
import { NapScene } from './NapScene'
import { DeviceShot } from './PhotoMock'

/** Back to top, with a ring that fills as you scroll down the page. */
function TopRing() {
  const ring = useRef<SVGCircleElement>(null)
  useEffect(() => {
    const c = ring.current
    if (!c) return
    let raf = 0
    const draw = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - innerHeight
      c.style.strokeDashoffset = String(1 - (max > 0 ? scrollY / max : 0))
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(draw)
    }
    draw()
    window.addEventListener('scroll', on, { passive: true })
    return () => {
      window.removeEventListener('scroll', on)
      cancelAnimationFrame(raf)
    }
  }, [])
  return (
    <button
      type="button"
      className="rl-top"
      onClick={() => (window.__lenis ? window.__lenis.scrollTo(0, { duration: 1.6 }) : window.scrollTo({ top: 0, behavior: 'smooth' }))}
    >
      <span className="rl-top__label">Back to top</span>
      <span className="rl-top__disc" aria-hidden="true">
        <svg viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="20" className="rl-top__track" />
          <circle cx="22" cy="22" r="20" className="rl-top__fill" pathLength="1" ref={ring} />
        </svg>
        <svg className="rl-top__arrow" width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  )
}

/** `doodles` is an optional last cell of the footer grid; pages that pass none render nothing there. */
export function Footer({ doodles }: { doodles?: ReactNode } = {}) {
  const shots = reelHero.shots
  const [paused, setPaused] = useState(false)
  return (
    <footer className="rl-foot">
      <div className={`rl-walk${paused ? ' is-paused' : ''}`}>
        <div className="rl-walk__strip" aria-hidden="true">
          <div className="rl-walk__row">
            {[...shots, ...shots].map((s, i) => (
              <div key={i} className="rl-walk__tile">
                <DeviceShot kind={s.kind} src={s.src} i={i} zoom={1} />
              </div>
            ))}
          </div>
        </div>
        <div className="rl-walk__base">
          <span className="rl-meta">The consoles, as they look today</span>
          <button type="button" className="rl-meta rl-pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? 'Play the strip' : 'Pause the strip'}
          </button>
        </div>
      </div>

      <div className="rl-nap">
        <div className="rl-nap__top">
          <div className="rl-nap__brand">
            <span className="rl-nap__name">
              <Logo size={30} />
              RivinityADS
            </span>
            <p className="rl-nap__line">{reelFooter.line}</p>
            <div className="rl-nap__scene">
              <NapScene />
            </div>
          </div>
          <div className="rl-nap__cols">
            {reelFooter.columns.map((col) => (
              <nav key={col.heading} aria-label={col.heading}>
                <p className="rl-nap__h">{col.heading}</p>
                {col.links.map((l) => (
                  <Go key={l.label} href={l.href} className="rl-nap__a">
                    {l.label}
                  </Go>
                ))}
              </nav>
            ))}
          </div>
          <div className="rl-nap__aside">
            <p className="rl-nap__h rl-nap__h--big">{reelFooter.contactLabel}</p>
            <p className="rl-nap__note">{reelFooter.note}</p>
            <Go href={reelFooter.contact.href} className="rl-nap__btn">
              {reelFooter.contact.label}
            </Go>
          </div>
          {doodles}
        </div>
        <div className="rl-nap__legal">
          <span>{reelFooter.copyright}</span>
          <TopRing />
        </div>
      </div>
    </footer>
  )
}
