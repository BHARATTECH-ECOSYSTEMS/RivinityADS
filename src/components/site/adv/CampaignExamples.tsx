'use client'

import { useEffect, useRef, useState } from 'react'
import { advExamples as D } from '@/data/advertisers'
import { gsap, reduced, Go, Arrow } from '@/components/reel/kit'
import './adv-a.css'

type Kind = 'full' | 'soft' | 'open'

/** Section 2: three example campaigns behind tabs. */
export function CampaignExamples() {
  const [cur, setCur] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const panel = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  const t = D.tabs[cur]

  // one square per check, in the order the states are listed
  const squares: Kind[] = t.grid.states.flatMap((s) => Array<Kind>(s.count).fill(s.kind))

  // entrance: rows and squares settle in once, the first time the card is reached
  useEffect(() => {
    const el = panel.current
    if (!el || reduced()) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 78%', once: true } })
      tl.from('[data-in]', { y: 14, opacity: 0, duration: 0.7, stagger: 0.06, ease: 'expo.out' }, 0)
      tl.from('.adv-ex__sq', { scale: 0.6, opacity: 0, duration: 0.5, stagger: 0.025, ease: 'back.out(2)' }, 0.25)
    }, el)
    return () => ctx.revert()
  }, [])

  // tab switch: the new content arrives with a short stagger
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = panel.current
    if (!el || reduced()) return
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-in]', { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, stagger: 0.035, ease: 'power3.out', overwrite: true })
      gsap.fromTo('.adv-ex__sq', { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, stagger: 0.012, ease: 'back.out(2)', overwrite: true })
    }, el)
    return () => ctx.revert()
  }, [cur])

  const onKey = (e: React.KeyboardEvent) => {
    const n = D.tabs.length
    const next = e.key === 'ArrowRight' ? (cur + 1) % n : e.key === 'ArrowLeft' ? (cur - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (next < 0) return
    e.preventDefault()
    setCur(next)
    tabs.current[next]?.focus()
  }

  return (
    <section className="adv-sec adv-ex" aria-labelledby="adv-ex-h">
      <div className="adv-wrap">
        <header className="adv-head">
          <p className="adv-eyebrow">{D.eyebrow}</p>
          <h2 className="rl-h2" id="adv-ex-h">
            {D.title[0]}
            <br />
            {D.title[1]}
          </h2>
          <p className="adv-lede">{D.body}</p>
        </header>

        <div className="adv-ex__tabs" role="tablist" aria-label={D.eyebrow} onKeyDown={onKey}>
          {D.tabs.map((x, i) => (
            <button
              key={x.id}
              ref={(b) => {
                tabs.current[i] = b
              }}
              type="button"
              role="tab"
              id={`adv-ex-tab-${x.id}`}
              aria-selected={i === cur}
              aria-controls="adv-ex-panel"
              tabIndex={i === cur ? 0 : -1}
              className="adv-ex__tab"
              data-tone={x.tone}
              onClick={() => setCur(i)}
            >
              {x.tab}
            </button>
          ))}
        </div>

        <div
          ref={panel}
          className="adv-ex__card adv-card"
          id="adv-ex-panel"
          role="tabpanel"
          aria-labelledby={`adv-ex-tab-${t.id}`}
          data-tone={t.tone}
        >
          <div className="adv-ex__copy">
            <p className="adv-ex__badge" data-in>
              {t.tab}
            </p>
            <h3 className="adv-ex__title" data-in>
              {t.title[0]}
              <br />
              {t.title[1]}
            </h3>
            <dl className="adv-ex__rows">
              {t.rows.map((r, i) => (
                <div key={D.rowLabels[i]} className="adv-ex__row" data-in>
                  <dt>{D.rowLabels[i]}</dt>
                  <dd>{r}</dd>
                </div>
              ))}
            </dl>
            <Go href={t.link.href} className="adv-link" data-in>
              {t.link.label}
              <Arrow />
            </Go>
          </div>

          <figure className="adv-ex__fig" aria-label={t.grid.result}>
            <div className="adv-ex__grid" aria-hidden="true">
              {squares.map((k, i) => (
                <span key={`${t.id}-${i}`} className={`adv-ex__sq adv-ex__sq--${k}`} />
              ))}
            </div>
            <ul className="adv-ex__legend" data-in>
              {t.grid.states.map((s) => (
                <li key={s.label}>
                  <i className={`adv-ex__sw adv-ex__sq--${s.kind}`} aria-hidden="true" />
                  <b>{s.count}</b> {s.label}
                </li>
              ))}
            </ul>
            <figcaption className="adv-ex__result" data-in>
              {t.grid.result}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
