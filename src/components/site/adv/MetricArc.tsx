'use client'

import { useEffect, useRef } from 'react'
import { advArc as D } from '@/data/advertisers'
import { gsap, ScrollTrigger } from '@/components/reel/kit'
import './adv-b.css'

const N = D.items.length
const STEP = 360 / N
const LIVE = '(min-width: 901px) and (prefers-reduced-motion: no-preference)'
const tone = (g: string) => D.groups.find((x) => x.key === g)!.tone
const firstOf = (g: string) => D.items.findIndex((x) => x.group === g)

/* The rim in a -1000..1000 box: one coloured arc per group, ticks inside it. */
const R = 960
const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`
}
const SEGMENTS = D.groups.map((g) => {
  const i = firstOf(g.key)
  const n = D.items.filter((x) => x.group === g.key).length
  const a0 = (i - 0.5) * STEP + 1.2
  const a1 = (i + n - 0.5) * STEP - 1.2
  return { key: g.key, tone: g.tone, d: `M${pt(a0, R)}A${R} ${R} 0 0 1 ${pt(a1, R)}` }
})
const TICKS = (() => {
  let d = ''
  for (let i = 0; i < N * 10; i++) {
    const deg = (i * STEP) / 10
    const major = i % 10 === 0
    d += `M${pt(deg, major ? 905 : 922)}L${pt(deg, 940)}`
  }
  return d
})()

export function MetricArc() {
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const trig = useRef<ScrollTrigger | null>(null)

  // Scroll so item k sits under the pointer (or, in the static list, to its group).
  const goTo = (k: number) => {
    const st = trig.current
    const lenis = window.__lenis
    if (st) {
      const y = st.start + ((k + 0.5) / N) * (st.end - st.start)
      if (lenis) lenis.scrollTo(y, { duration: 1.2 })
      else window.scrollTo({ top: y, behavior: 'smooth' })
      return
    }
    const el = document.getElementById(`adv-arc-${D.items[k].group}`)
    if (!el) return
    if (lenis) lenis.scrollTo(el, { offset: -110 })
    else el.scrollIntoView()
  }

  useEffect(() => {
    const sec = root.current
    const pin = track.current
    if (!sec || !pin) return
    const mm = gsap.matchMedia()
    mm.add(LIVE, () => {
      sec.classList.add('is-live')
      const ring = sec.querySelector<SVGSVGElement>('.adv-arc__ring')!
      const disc = sec.querySelector<HTMLElement>('.adv-arc__disc')!
      const labels = [...sec.querySelectorAll<HTMLElement>('.adv-arc__label')]
      const cards = [...sec.querySelectorAll<HTMLElement>('.adv-arc__panel')]
      const examples = [...sec.querySelectorAll<HTMLElement>('.adv-arc__ex')]
      const pills = [...sec.querySelectorAll<HTMLElement>('.adv-arc__group')]
      const setRing = gsap.quickSetter(ring, 'rotation', 'deg')
      const put = labels.map((el) => ({
        el,
        x: gsap.quickSetter(el, 'x', 'px'),
        y: gsap.quickSetter(el, 'y', 'px'),
        o: gsap.quickSetter(el, 'opacity'),
        seen: false,
      }))
      let radius = 0
      let cur = -1

      const show = (k: number) => {
        if (k === cur) return
        cur = k
        const g = D.items[k].group
        const on = (els: HTMLElement[]) =>
          els.forEach((el, i) => {
            el.classList.toggle('is-on', i === k)
            el.setAttribute('aria-hidden', String(i !== k))
          })
        on(cards)
        on(examples)
        labels.forEach((el, i) => el.classList.toggle('is-on', i === k))
        pills.forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.group === g)))
      }
      // The wheel turns continuously: item i sits at (i - a) steps from the top.
      const update = (p: number) => {
        // Still turning on every scroll, but slowing near each item so it settles under the pointer.
        const raw = Math.min(N - 1, Math.max(0, p * N - 0.5))
        const f = raw - Math.floor(raw)
        const a = Math.floor(raw) + f - (0.9 * Math.sin(2 * Math.PI * f)) / (2 * Math.PI)
        setRing(-a * STEP)
        put.forEach((s, i) => {
          const deg = (i - a) * STEP
          const rad = (deg * Math.PI) / 180
          s.x(radius * Math.sin(rad))
          s.y(-radius * Math.cos(rad))
          const o = Math.max(0, Math.min(1, (64 - Math.abs(deg)) / 18))
          s.o(o)
          // Labels off the visible arc leave the tab order; only flips touch visibility.
          if (o > 0 !== s.seen) {
            s.seen = o > 0
            s.el.style.visibility = s.seen ? 'visible' : 'hidden'
          }
        })
        show(Math.round(a))
      }
      const state = { p: 0 }
      const tween = gsap.to(state, {
        p: 1,
        ease: 'none',
        onUpdate: () => update(state.p),
        scrollTrigger: {
          trigger: pin,
          start: 'top top',
          end: () => '+=' + Math.round(window.innerHeight * 2.5),
          pin: true,
          scrub: 0.4,
          invalidateOnRefresh: true,
          onRefresh: () => {
            radius = disc.offsetWidth / 2
            update(state.p)
          },
        },
      })
      trig.current = tween.scrollTrigger ?? null
      radius = disc.offsetWidth / 2
      update(0)
      return () => {
        trig.current = null
        tween.scrollTrigger?.kill()
        tween.kill()
        sec.classList.remove('is-live')
        gsap.set(labels, { clearProps: 'all' })
        gsap.set(ring, { clearProps: 'transform' })
        ;[...cards, ...examples, ...labels].forEach((el) => {
          el.classList.remove('is-on')
          el.removeAttribute('aria-hidden')
        })
        pills.forEach((el) => el.removeAttribute('aria-pressed'))
      }
    })
    return () => mm.revert()
  }, [])

  return (
    <section className="adv-sec adv-arc" aria-labelledby="adv-arc-h" ref={root}>
      <div className="adv-arc__track" ref={track}>
        <div className="adv-wrap adv-arc__top">
          <div className="adv-arc__copy">
            <p className="adv-eyebrow">{D.eyebrow}</p>
            <h2 className="rl-h2" id="adv-arc-h">
              {D.title[0]}
              <br />
              {D.title[1]}
            </h2>
            <p className="adv-arc__body">{D.body}</p>
            <div className="adv-arc__groups">
              {D.groups.map((g) => (
                <button key={g.key} type="button" className="adv-arc__group" data-tone={g.tone} data-group={g.key} onClick={() => goTo(firstOf(g.key))}>
                  {g.label}
                  <span>{D.items.filter((x) => x.group === g.key).length}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="adv-arc__card adv-glass">
            {D.items.map((it, i) => {
              const g = D.groups.find((x) => x.key === it.group)!
              return (
                <div key={it.title} className="adv-arc__panel" data-tone={g.tone}>
                  <p className="adv-arc__card-k">
                    <span>{g.label}</span>
                    <span className="adv-arc__count">{`${i + 1} of ${N}`}</span>
                  </p>
                  <p className="adv-arc__card-title">
                    <i aria-hidden="true" />
                    {it.title}
                  </p>
                  <p className="adv-arc__card-sub">{it.sub}</p>
                  <p className="adv-arc__card-body">{it.body}</p>
                  <p className="adv-arc__card-shown">
                    {D.shownLabel} <b>{it.shown}</b>
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        <div className="adv-arc__wheel">
          <div className="adv-arc__disc" />
          <svg className="adv-arc__ring" viewBox="-1000 -1000 2000 2000" aria-hidden="true">
            <path d={TICKS} className="adv-arc__ticks" />
            {SEGMENTS.map((s) => (
              <path key={s.key} d={s.d} className="adv-arc__seg" data-tone={s.tone} />
            ))}
          </svg>
          <span className="adv-arc__pointer" aria-hidden="true" />
          {D.items.map((it, i) => (
            <button key={it.title} type="button" className="adv-arc__label" data-tone={tone(it.group)} onClick={() => goTo(i)}>
              {it.title}
            </button>
          ))}
          <div className="adv-arc__inside">
            {D.items.map((it) => (
              <div key={it.title} className="adv-arc__ex" data-tone={tone(it.group)}>
                <p className="adv-arc__ex-k">
                  {D.exampleLabel} · {it.title}
                </p>
                <p className="adv-arc__ex-v">
                  <b>{it.example.value}</b> <span>{it.example.unit}</span>
                </p>
                <p className="adv-arc__ex-line">{it.example.line}</p>
                <dl>
                  {it.example.rows.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="adv-wrap adv-arc__list">
        {D.groups.map((g) => (
          <div key={g.key} className="adv-arc__list-group" id={`adv-arc-${g.key}`} data-tone={g.tone}>
            <h3>{g.label}</h3>
            <ul>
              {D.items
                .filter((x) => x.group === g.key)
                .map((it) => (
                  <li key={it.title}>
                    <p className="adv-arc__list-v">
                      <b>{it.example.value}</b> {it.example.unit}
                    </p>
                    <h4>{it.title}</h4>
                    <p className="adv-arc__card-sub">{it.sub}</p>
                    <p>{it.body}</p>
                    <p className="adv-arc__card-shown">
                      {D.shownLabel} <b>{it.shown}</b>
                    </p>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
