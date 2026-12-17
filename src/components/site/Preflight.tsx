'use client'

import { useEffect, useRef, useState } from 'react'
import { advertisersPage } from '@/data/site'
import { Art } from '@/components/reel/Formats'
import { LimeButton, reduced } from '@/components/reel/kit'
import { Mark, Marked } from '@/components/reel/Mark'

const D = advertisersPage.preflight

/** The ad tester in miniature: switch variant and device, watch the checks pass. */
export function Preflight() {
  const [v, setV] = useState(0)
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [passed, setPassed] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const cur = D.variants[v]

  // checks tick through each time the section comes into view or the variant changes
  useEffect(() => {
    const el = box.current
    if (!el) return
    let t: ReturnType<typeof setInterval> | undefined
    const start = () => {
      if (t) clearInterval(t)
      if (reduced()) return setPassed(D.checks.length)
      setPassed(0)
      t = setInterval(() => setPassed((n) => (n >= D.checks.length ? n : n + 1)), 420)
    }
    const io = new IntersectionObserver(([e]) => e.isIntersecting && start(), { threshold: 0.35 })
    io.observe(el)
    return () => {
      io.disconnect()
      if (t) clearInterval(t)
    }
  }, [v, device])

  return (
    <section className="rl-pf" aria-labelledby="rl-pf-h">
      <div className="rl-pf__head">
        <h2 id="rl-pf-h" className="rl-h2">
          {D.title[0]}
          <br />
          <Marked>{D.title[1]}</Marked>
        </h2>
        <div>
          <p>{D.body}</p>
          <LimeButton href={D.link.href} label={D.link.label} />
        </div>
      </div>
      <div className="rl-pf__panel" ref={box}>
        <div className="rl-pf__controls">
          <div className="rl-seg" role="group" aria-label="Variant">
            {D.variants.map((x, i) => (
              <button key={x.id} type="button" aria-pressed={v === i} className={v === i ? 'is-on' : ''} onClick={() => setV(i)}>
                Variant {x.id}
              </button>
            ))}
          </div>
          <div className="rl-seg" role="group" aria-label="Preview device">
            {(['desktop', 'mobile'] as const).map((d) => (
              <button key={d} type="button" aria-pressed={device === d} className={device === d ? 'is-on' : ''} onClick={() => setDevice(d)}>
                {d === 'desktop' ? 'Desktop' : 'Phone'}
              </button>
            ))}
          </div>
        </div>
        <div className="rl-pf__body">
          <div className={`rl-pf__stage rl-pf__stage--${device}`}>
            <div className="rl-pf__feed" aria-hidden="true">
              <span className="rl-pf__line" />
              <span className="rl-pf__line rl-pf__line--s" />
            </div>
            <article key={cur.id + device} className="rl-pf__ad">
              <Art tone={cur.tone as 'nila' | 'ledger'} />
              <div className="rl-pf__copy">
                <small>Sponsored by {cur.brand}</small>
                <b>{cur.head}</b>
                <p>{cur.text}</p>
                <span className="rl-fmt__cta">{cur.cta}</span>
              </div>
            </article>
            <div className="rl-pf__feed" aria-hidden="true">
              <span className="rl-pf__line" />
              <span className="rl-pf__line rl-pf__line--m" />
              <span className="rl-pf__line rl-pf__line--s" />
            </div>
          </div>
          <div className="rl-pf__checks">
            <p className="rl-pf__label">Automated checks</p>
            <ul>
              {D.checks.map((c, i) => (
                <li key={c} className={i < passed ? 'is-ok' : ''}>
                  {c}
                  <span className="rl-pf__tick" aria-hidden="true">
                    <svg viewBox="0 0 12 12" fill="none">
                      <path d="M2.5 6.2 5 8.6l4.6-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </li>
              ))}
            </ul>
            <p className={`rl-pf__sum${passed >= D.checks.length ? ' is-ok' : ''}`} role="status">
              {passed >= D.checks.length ? `${D.checks.length} of ${D.checks.length} checks passed` : `Checking ${passed} of ${D.checks.length}`}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
