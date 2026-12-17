'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { reelNav } from '@/data/reel'
import { Arrow, Go, Logo } from './kit'

const House = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)
const Globe = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.3" />
    <path d="M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12" stroke="currentColor" strokeWidth="1.1" />
  </svg>
)
const Chevron = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M3 4.5 6 7.5l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/**
 * The reel's nav: separate dark pills (logo disc, links, language, the lime
 * call to action and its arrow) joined by liquid necks. The necks come from a
 * goo filter on a hidden copy of the shapes; the real controls sit on top,
 * crisp. A white pill glides to the hovered link and settles on the page.
 */
export function Nav() {
  const [open, setOpen] = useState(false)
  const [lang, setLang] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const path = usePathname()
  const isOn = useCallback((href: string) => (href === '/' ? path === '/' : !!path?.startsWith(href)), [path])
  const links = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const ghostPill = useRef<HTMLSpanElement>(null)
  const langBox = useRef<HTMLDivElement>(null)

  const moveTo = useCallback((el: HTMLElement | null) => {
    for (const p of [pill.current, ghostPill.current]) {
      if (!p) continue
      if (!el) {
        p.style.opacity = '0'
        continue
      }
      // the link sits in an li; measure from the links row
      const x = el.offsetLeft + (el.parentElement?.offsetLeft ?? 0)
      p.style.opacity = '1'
      p.style.width = `${el.offsetWidth}px`
      p.style.transform = `translateX(${x}px)`
    }
  }, [])
  const settle = useCallback(() => {
    const el = links.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? null
    moveTo(el)
  }, [moveTo])

  useLayoutEffect(() => {
    settle()
  }, [settle, path])
  useEffect(() => {
    const onResize = () => settle()
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, { passive: true })
    document.fonts?.ready.then(settle)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
    }
  }, [settle])
  useEffect(() => {
    if (!lang) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !langBox.current?.contains(e.target as Node)) setLang(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', close)
    }
  }, [lang])

  const renderLinks = (ghost: boolean) => (
    <div className="rl-gn__links" ref={ghost ? undefined : links} onPointerLeave={ghost ? undefined : settle}>
      <span className="rl-gn__pill" ref={ghost ? ghostPill : pill} aria-hidden="true" />
      {reelNav.links.map((l, i) => (
        <span key={l.label} className="rl-gn__li">
          {i > 0 && <i className="rl-gn__div" aria-hidden="true" />}
          {ghost ? (
            <span className="rl-gn__a">
              {i === 0 && <House />}
              {l.label}
            </span>
          ) : (
            <Go
              href={l.href}
              className={`rl-gn__a${isOn(l.href) ? ' is-active' : ''}`}
              aria-current={isOn(l.href) ? 'page' : undefined}
              onPointerEnter={(e) => moveTo(e.currentTarget)}
              onFocus={(e) => moveTo(e.currentTarget)}
              onBlur={settle}
            >
              {i === 0 && <House />}
              {l.label}
            </Go>
          )}
        </span>
      ))}
    </div>
  )

  const renderBar = (ghost: boolean) => (
    <div className={`rl-gn__row${ghost ? ' rl-gn__row--ghost' : ''}`}>
      <i className="rl-gn__bridge" aria-hidden="true" />
      <span className="rl-gn__seg rl-gn__seg--logo">
        {ghost ? (
          <span className="rl-gn__logo" />
        ) : (
          <Go href="/" className="rl-gn__logo" aria-label={`${reelNav.brand} home`}>
            <Logo size={21} />
          </Go>
        )}
      </span>
      <span className="rl-gn__seg rl-gn__seg--links">{renderLinks(ghost)}</span>
      <span className="rl-gn__seg rl-gn__seg--lang">
        {ghost ? (
          <span className="rl-gn__lang">
            <Globe /> EN <Chevron />
          </span>
        ) : (
          <div className="rl-gn__langbox" ref={langBox}>
            <button type="button" className="rl-gn__lang" aria-haspopup="menu" aria-expanded={lang} aria-label="Language: English" onClick={() => setLang((v) => !v)}>
              <Globe /> EN <Chevron />
            </button>
            {lang && (
              <div className="rl-gn__menu" role="menu">
                <button type="button" role="menuitemradio" aria-checked="true" onClick={() => setLang(false)}>
                  English
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M2.5 6.2 5 8.6l4.6-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        )}
      </span>
      <span className="rl-gn__seg rl-gn__seg--cta">
        {ghost ? (
          <span className="rl-gn__cta">{reelNav.cta.label}</span>
        ) : (
          <Go href={reelNav.cta.href} className="rl-gn__cta">
            {reelNav.cta.label}
          </Go>
        )}
      </span>
      <span className="rl-gn__seg rl-gn__seg--arrow">
        {ghost ? (
          <span className="rl-gn__arrow" />
        ) : (
          <Go href={reelNav.cta.href} className="rl-gn__arrow" aria-hidden="true" tabIndex={-1}>
            <Arrow />
          </Go>
        )}
      </span>
      <span className="rl-gn__seg rl-gn__seg--burger">
        {ghost ? (
          <span className="rl-gn__burger" />
        ) : (
          <button
            type="button"
            className="rl-gn__burger"
            aria-expanded={open}
            aria-controls="rl-sheet"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <span />
            <span />
          </button>
        )}
      </span>
    </div>
  )

  return (
    <header className={`rl-nav rl-gn${open ? ' is-open' : ''}${scrolled ? ' is-scrolled' : ''}`}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="rl-goo" x="-10%" y="-60%" width="120%" height="220%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </svg>
      <div className="rl-gn__wrap">
        <div className="rl-gn__goo" aria-hidden="true">
          {renderBar(true)}
        </div>
        {renderBar(false)}
      </div>
      <nav id="rl-sheet" className="rl-nav__sheet" aria-label="Mobile navigation" hidden={!open}>
        {reelNav.links.map((l) => (
          <Go key={l.label} href={l.href} onClick={() => setOpen(false)} aria-current={isOn(l.href) ? 'page' : undefined}>
            {l.label}
          </Go>
        ))}
        <Go href={reelNav.login.href} onClick={() => setOpen(false)}>
          {reelNav.login.label}
        </Go>
      </nav>
    </header>
  )
}
