/* eslint-disable @next/next/no-img-element -- console screenshots, sized by CSS */
'use client'

import { useEffect, useRef, useState } from 'react'
import { publishersPage as D } from '@/data/site'
import { ScrollTrigger, reduced, useTyper, useReveal, LimeButton, TextLink, Go, Arrow } from '@/components/reel/kit'
import { Cta } from '@/components/reel/Cta'
import { Earnings } from './Earnings'
import { SiteShell } from '@/components/reel/SiteShell'
import { WireSite, type SlotId } from './WireSite'
import { Mark, Marked } from '@/components/reel/Mark'

const ORDER: SlotId[] = ['banner', 'display', 'native', 'push', 'social']

/** The hero holds while a pencil-drawn page fills its ad slots, one per beat of scroll. */
function FillHero() {
  const sec = useRef<HTMLElement>(null)
  const [n, setN] = useState(0)
  const { text, typing } = useTyper(D.hero.words, { hold: 2200 })
  useEffect(() => {
    const el = sec.current
    if (!el) return
    if (reduced()) {
      const t = setTimeout(() => setN(ORDER.length), 0)
      return () => clearTimeout(t)
    }
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (s) => setN(Math.min(ORDER.length, Math.floor(s.progress * (ORDER.length + 0.6) + 0.35))),
    })
    return () => st.kill()
  }, [])
  return (
    <section className="rl-fill" ref={sec}>
      <div className="rl-fill__stick">
        <div className="rl-phero__copy rl-fill__copy">
          <h1 className="rl-hero__title rl-phero__title">
            <span className="rl-hero__line">{D.hero.lead}</span>
            <span className="rl-hero__line">
              <span className="rl-hero__word">
                <span className="rl-hero__hl" aria-hidden="true" />
                <span className="rl-hero__wtext">{text}</span>
                <span className={`rl-caret${typing ? ' is-typing' : ''}`} aria-hidden="true" />
              </span>
            </span>
            <span className="sr-only">{D.hero.words.join(' ')}</span>
          </h1>
          <p className="rl-phero__body">{D.hero.body}</p>
          <div className="rl-phero__cta">
            <LimeButton href={D.hero.primary.href} label={D.hero.primary.label} />
            <TextLink href={D.hero.secondary.href} label={D.hero.secondary.label} />
          </div>
          <Mark kind="arrow" className="rl-fill__arrow" />
          <ol className="rl-fill__count" aria-hidden="true">
            {ORDER.map((k, i) => (
              <li key={k} className={i < n ? 'is-on' : ''}>
                {k === 'display' ? 'Display' : k[0].toUpperCase() + k.slice(1)}
              </li>
            ))}
          </ol>
        </div>
        <div className="rl-fill__visual">
          <WireSite device="desktop" show={ORDER.slice(0, n)} className="rl-fill__desk" />
          <WireSite device="mobile" show={ORDER.slice(0, n)} className="rl-fill__phone" />
        </div>
      </div>
    </section>
  )
}

/** Same pinned-screen pattern as the home features, for the publisher flow. */
function PubSteps() {
  const list = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const head = useReveal<HTMLDivElement>({ selector: '.rl-rv' })
  useEffect(() => {
    const el = list.current
    if (!el) return
    const rows = Array.from(el.querySelectorAll<HTMLElement>('.rl-row'))
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(rows.indexOf(e.target as HTMLElement))),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    rows.forEach((r) => io.observe(r))
    return () => io.disconnect()
  }, [])
  const cur = D.steps.items[active]
  return (
    <section className="rl-services" aria-labelledby="rl-pubsteps-h">
      <div className="rl-statement" ref={head}>
        <h2 id="rl-pubsteps-h" className="rl-h2 rl-rv">
          {D.steps.title[0]}
          <br />
          <Marked>{D.steps.title[1]}</Marked>
        </h2>
      </div>
      <div className="rl-feat">
        <div className="rl-rows" ref={list}>
          {D.steps.items.map((s, i) => (
            <Go key={s.title} href="/signup" className={`rl-row${active === i ? ' is-hot' : ''}`} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)}>
              <span className="rl-row__n rl-fig">{String(i + 1).padStart(2, '0')}</span>
              <span className="rl-row__name">
                <span className="rl-row__title">{s.title}</span>
              </span>
              <span className="rl-row__body">
                <span className="rl-row__inner">
                  <span>{s.body}</span>
                  <img src={s.shot} alt="" loading="lazy" className="rl-row__shot" />
                </span>
              </span>
              <span className="rl-row__go">
                <Arrow />
              </span>
            </Go>
          ))}
        </div>
        <aside className="rl-stage" aria-hidden="true" style={{ ['--tint' as string]: ['#e6e4f7', '#eef6c8', '#dcefe9', '#f6e8dc'][active] }}>
          <div className="rl-stage__head">
            <span className="rl-fig">
              {String(active + 1).padStart(2, '0')} / {String(D.steps.items.length).padStart(2, '0')}
            </span>
            <span className="rl-stage__title">{cur.title}</span>
          </div>
          <div className="rl-stage__screen" data-tilt>
            {D.steps.items.map((s, i) => (
              <img key={i} src={s.shot} alt="" loading="lazy" className={active === i ? 'is-on' : ''} />
            ))}
          </div>
        </aside>
      </div>
    </section>
  )
}

/** The embed tag types itself in; Copy really copies it. */
export function TagBlock() {
  const [shown, setShown] = useState(0)
  const [state, setState] = useState<'idle' | 'ok' | 'err'>('idle')
  const box = useRef<HTMLDivElement>(null)
  const code = D.tag.snippet
  useEffect(() => {
    const el = box.current
    if (!el) return
    let t: ReturnType<typeof setInterval> | undefined
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || t) return
      if (reduced()) return setShown(code.length)
      t = setInterval(() => {
        setShown((k) => {
          if (k >= code.length) {
            clearInterval(t)
            return k
          }
          return k + 2
        })
      }, 16)
    }, { threshold: 0.5 })
    io.observe(el)
    return () => {
      io.disconnect()
      if (t) clearInterval(t)
    }
  }, [code])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setState('ok')
    } catch {
      setState('err')
    }
    setTimeout(() => setState('idle'), 2200)
  }
  return (
    <section className="rl-tag-sec" aria-labelledby="rl-tag-h">
      <div className="rl-tag-sec__card" ref={box}>
        <div className="rl-tag-sec__text">
          <h2 id="rl-tag-h" className="rl-h2 rl-h2--light">
            {D.tag.title[0]}
            <br />
            <Marked kind="squiggle">{D.tag.title[1]}</Marked>
          </h2>
          <p>{D.tag.body}</p>
        </div>
        <div className="rl-code">
          <div className="rl-code__bar">
            <span className="rl-fig">index.html</span>
            <button type="button" className="rl-code__copy" onClick={copy}>
              {state === 'ok' ? D.tag.copied : D.tag.copy}
            </button>
          </div>
          <pre>
            <code>
              {code.slice(0, shown)}
              <span className="rl-caret rl-caret--lime" aria-hidden="true" />
            </code>
          </pre>
          <span className="sr-only">{code}</span>
          <p className="rl-code__status" role="status">
            {state === 'ok' ? 'Embed snippet copied to clipboard.' : state === 'err' ? D.tag.error : ''}
          </p>
        </div>
      </div>
    </section>
  )
}

export function PublishersPage() {
  return (
    <SiteShell>
      <FillHero />
      <PubSteps />
      <TagBlock />
      <Earnings />
      <Cta data={D.cta} band={false} />
    </SiteShell>
  )
}
