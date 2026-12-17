'use client'

import { useEffect, useRef } from 'react'
import { advDial as D } from '@/data/advertisers'
import { gsap } from '@/components/reel/kit'
import './adv-b.css'

const N = D.steps.length
/** Pinned, scrubbed dial only where it fits and motion is welcome; else a static list. */
const LIVE = '(min-width: 901px) and (prefers-reduced-motion: no-preference)'
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/* Tick ring in a 200 x 200 box: a major tick at each node, eleven minor between. */
const TICKS = (() => {
  let d = ''
  const total = N * 12
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2 - Math.PI / 2
    const major = i % 12 === 0
    const r1 = major ? 81 : 84
    const r2 = 88
    d += `M${(100 + r1 * Math.cos(a)).toFixed(2)} ${(100 + r1 * Math.sin(a)).toFixed(2)}L${(100 + r2 * Math.cos(a)).toFixed(2)} ${(100 + r2 * Math.sin(a)).toFixed(2)}`
  }
  return d
})()

/* One small line drawing per step (140 x 92 box). `acc` strokes take the step colour. */
const P = (d: string, acc = false) => <path d={d} pathLength={1} className={acc ? 'acc' : undefined} />
const ART: Record<string, React.ReactNode> = {
  brief: (
    <>
      {P('M14 80h112')}
      {P('M52 14h36v9H52z', true)}
      {P('M34 28h72l-6 12H40z')}
      {P('M40 40q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0')}
      {P('M42 44v36M98 44v36')}
      {P('M60 80V56h18v24')}
      {P('M84 52h8v9h-8z', true)}
    </>
  ),
  creative: (
    <>
      {P('M14 80h112')}
      {P('M22 20h44v52H22z')}
      {P('M22 44h44')}
      {P('M39 32a5 5 0 1 0 10 0a5 5 0 1 0-10 0', true)}
      {P('M28 54h32M28 62h20')}
      {P('M76 30h44v42H76z')}
      {P('M94 30v42')}
      {P('M100 40h14M100 48h10')}
      {P('M100 58h14v7h-14z', true)}
    </>
  ),
  targeting: (
    <>
      <ellipse cx="46" cy="72" rx="30" ry="8" className="dash" />
      <ellipse cx="100" cy="74" rx="22" ry="6" className="dash" />
      {P('M46 70c-9-11-13-18-13-25a13 13 0 0 1 26 0c0 7-4 14-13 25z')}
      {P('M43 45a3 3 0 1 0 6 0a3 3 0 1 0-6 0', true)}
      {P('M100 72c-7-8-10-13-10-18a10 10 0 0 1 20 0c0 5-3 10-10 18z')}
      {P('M98 54a2 2 0 1 0 4 0a2 2 0 1 0-4 0', true)}
    </>
  ),
  budget: (
    <>
      {P('M14 80h112')}
      {P('M36 36l40-16 7 16', true)}
      {P('M32 36h66a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6V42a6 6 0 0 1 6-6z')}
      {P('M88 50h22v15H88a7.5 7.5 0 0 1 0-15z')}
      {P('M89 57.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0', true)}
    </>
  ),
  preflight: (
    <>
      {P('M28 14h84v66H28z')}
      {P('M38 24h9v9h-9zM38 38h9v9h-9zM38 52h9v9h-9zM38 66h9v9h-9z')}
      {P('M39.5 28.5l2.5 2.5 4.5-5M39.5 42.5l2.5 2.5 4.5-5M39.5 56.5l2.5 2.5 4.5-5M39.5 70.5l2.5 2.5 4.5-5', true)}
      {P('M54 28.5h44M54 42.5h36M54 56.5h40M54 70.5h30')}
    </>
  ),
  approval: (
    <>
      {P('M14 80h112')}
      {P('M38 12h38l12 12v56H38z')}
      {P('M76 12v12h12')}
      {P('M46 32h26M46 40h32M46 48h20')}
      {P('M78 64a14 14 0 1 0 28 0a14 14 0 1 0-28 0', true)}
      {P('M85 64l5 5 9-10', true)}
    </>
  ),
  live: (
    <>
      {P('M24 14v66h100')}
      {P('M24 58h100M24 36h100')}
      {P('M28 72l18-12 14 6 18-20 14 4 22-28', true)}
      {P('M111 22a3 3 0 1 0 6 0a3 3 0 1 0-6 0', true)}
    </>
  ),
  done: (
    <>
      {P('M42 46a28 28 0 1 0 56 0a28 28 0 1 0-56 0', true)}
      {P('M57 47l9 9 17-19', true)}
    </>
  ),
}

export function CampaignDial() {
  const root = useRef<HTMLElement>(null)
  const band = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const sec = root.current
    const pin = band.current
    if (!sec || !pin) return
    const mm = gsap.matchMedia()
    mm.add(LIVE, () => {
      sec.classList.add('is-live')
      const dial = sec.querySelector<HTMLElement>('.adv-dial__dial')!
      const arc = sec.querySelector<SVGCircleElement>('.adv-dial__arc')!
      const hand = sec.querySelector<HTMLElement>('.adv-dial__hand')!
      const reads = [...sec.querySelectorAll<HTMLElement>('.adv-dial__read')]
      const arts = [...sec.querySelectorAll<HTMLElement>('.adv-dial__art')]
      const nodes = [...sec.querySelectorAll<HTMLElement>('.adv-dial__node')]
      const dashes = [...sec.querySelectorAll<HTMLElement>('.adv-dial__strip li')]
      const setHand = gsap.quickSetter(hand, 'rotation', 'deg')
      const setArc = gsap.quickSetter(arc, 'strokeDashoffset')
      let cur = -1

      // Step changes only touch classes; the hand and arc move every frame.
      const show = (idx: number) => {
        if (idx === cur) return
        cur = idx
        const done = idx >= N
        dial.dataset.tone = done ? 'green' : D.steps[idx].tone
        sec.classList.toggle('is-done', done)
        reads.forEach((el, i) => {
          el.classList.toggle('is-on', i === idx)
          el.setAttribute('aria-hidden', String(i !== idx))
        })
        arts.forEach((el, i) => el.classList.toggle('is-on', i === idx))
        nodes.forEach((el, i) => {
          el.classList.toggle('is-on', i === idx)
          el.classList.toggle('is-past', i < idx)
        })
        dashes.forEach((el, i) => el.classList.toggle('is-on', i <= idx))
      }
      const update = (p: number) => {
        // Eight holds (seven steps, then done). The hand rests on a node for most
        // of each hold and travels to the next one in its last quarter.
        const a = Math.min(N + 0.999, p * (N + 1))
        const base = Math.floor(a)
        const pos = base >= N ? N : base + smooth((a - base - 0.72) / 0.26)
        setHand(pos * (360 / N))
        setArc(1 - pos / N)
        show(base >= N ? N : Math.round(pos))
      }
      const state = { p: 0 }
      update(0)
      const tween = gsap.to(state, {
        p: 1,
        ease: 'none',
        onUpdate: () => update(state.p),
        scrollTrigger: {
          trigger: pin,
          start: 'top top',
          end: () => '+=' + Math.round(window.innerHeight * 2.5),
          pin: true,
          scrub: 0.35,
          invalidateOnRefresh: true,
        },
      })
      return () => {
        tween.scrollTrigger?.kill()
        tween.kill()
        sec.classList.remove('is-live', 'is-done')
        ;[...reads, ...arts, ...nodes, ...dashes].forEach((el) => el.classList.remove('is-on', 'is-past'))
        reads.forEach((el) => el.removeAttribute('aria-hidden'))
        delete dial.dataset.tone
      }
    })
    return () => mm.revert()
  }, [])

  const t = D.draft
  return (
    <section className="adv-sec adv-dial" aria-labelledby="adv-dial-h" ref={root}>
      <div className="adv-dial__band" ref={band}>
        <div className="adv-wrap adv-dial__grid">
          <div className="adv-dial__copy">
            <p className="adv-eyebrow">{D.eyebrow}</p>
            <h2 className="rl-h2" id="adv-dial-h">
              {D.title[0]}
              <br />
              {D.title[1]}
            </h2>
            <p className="adv-dial__ref">{D.ref}</p>
            <p className="adv-dial__body">{D.body}</p>
            <ol className="adv-dial__reads">
              {[...D.steps, { ...D.done, key: 'done', tone: 'green' as const }].map((s) => (
                <li key={s.key} className="adv-dial__read" data-tone={s.tone}>
                  <p className="adv-dial__stage">{s.stage}</p>
                  <p className="adv-dial__title">
                    {s.title}
                    <span aria-hidden="true">.</span>
                  </p>
                  <p className="adv-dial__line">{s.line}</p>
                </li>
              ))}
            </ol>
            <ol className="adv-dial__strip" aria-hidden="true">
              {D.steps.map((s) => (
                <li key={s.key} data-tone={s.tone} />
              ))}
            </ol>
          </div>

          <div className="adv-dial__dial" data-tone="green" aria-hidden="true">
            <svg className="adv-dial__ring" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="97" className="adv-dial__base" />
              <path d={TICKS} className="adv-dial__ticks" />
              <circle cx="100" cy="100" r="97" pathLength={1} className="adv-dial__arc" transform="rotate(-90 100 100)" />
            </svg>
            <div className="adv-dial__hand">
              <span />
            </div>
            <div className="adv-dial__face">
              {[...D.steps, { key: 'done', stage: D.done.stage, tone: 'green' as const, center: ['', ''] }].map((s) => (
                <div key={s.key} className="adv-dial__art" data-tone={s.tone}>
                  <p className="adv-dial__art-k">{s.stage}</p>
                  <svg viewBox="0 0 140 92">{ART[s.key]}</svg>
                  {s.key !== 'done' && (
                    <p className="adv-dial__art-cap">
                      <span>{s.center[0]}</span>
                      <span>{s.center[1]}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
            <ol className="adv-dial__nodes">
              {D.steps.map((s, i) => (
                <li key={s.key} className="adv-dial__node" data-tone={s.tone} style={{ '--a': `${-90 + (i * 360) / N}deg` } as React.CSSProperties}>
                  <span>{s.node}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      <div className="adv-wrap adv-dial__review">
        <div className="adv-card adv-dial__sheet">
          <div className="adv-dial__sheet-head">
            <p>
              <span className="adv-dial__sheet-k">{t.label}</span>
              <span className="adv-dial__sheet-name">{t.name}</span>
            </p>
            <span className="adv-status adv-status--warn">{t.status}</span>
          </div>
          <ul className="adv-dial__tally">
            {t.stats.map((s) => (
              <li key={s.label} data-tone={s.tone}>
                <b>{s.value}</b>
                <span>{s.label}</span>
              </li>
            ))}
          </ul>
          <table className="adv-dial__table">
            <thead>
              <tr>
                {t.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((r) => (
                <tr key={r.item[0]}>
                  <td>
                    <b>{r.item[0]}</b>
                    <span>{r.item[1]}</span>
                  </td>
                  <td>{r.against}</td>
                  <td>
                    <span className={`adv-status adv-status--${r.kind}`}>{r.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="adv-dial__aside">
          <h3>{t.asideTitle}</h3>
          <p>{t.aside}</p>
          <p className="adv-dial__note">{t.note}</p>
        </div>
      </div>
    </section>
  )
}
