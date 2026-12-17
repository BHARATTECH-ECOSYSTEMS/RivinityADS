/* eslint-disable @next/next/no-img-element -- decorative console screenshots, sized by CSS */
'use client'

import { useEffect, useRef, useState } from 'react'
import { reelSteps } from '@/data/reel'
import { ScrollTrigger, reduced, TextLink } from './kit'
import { StepIcon } from './Doodles'
import { Founder } from './Founder'
import { Shader, CONTOUR } from './Shader'
import { Mark, Marked } from './Mark'

type Pt = [number, number]

/**
 * Centripetal Catmull-Rom through points -> cubic Bezier path. The uniform
 * variant overshoots where neighbouring points are unevenly spaced and draws
 * cusps and little self-knots; the centripetal one (alpha 0.5) never does.
 */
function spline(pts: Pt[]) {
  const dist = (a: Pt, b: Pt) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) // |ab|^0.5
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const d1 = dist(p0, p1)
    const d2 = dist(p1, p2)
    const d3 = dist(p2, p3)
    const ctl = (a: Pt, b: Pt, c: Pt, da: number, db: number): Pt =>
      // control point next to b, pulled toward c and away from a
      da < 1e-6 || db < 1e-6
        ? [b[0] + (c[0] - b[0]) / 3, b[1] + (c[1] - b[1]) / 3]
        : [0, 1].map(
            (k) => (da * da * c[k] - db * db * a[k] + (2 * da * da + 3 * da * db + db * db) * b[k]) / (3 * da * (da + db)),
          ) as Pt
    const c1 = ctl(p0, p1, p2, d1, d2)
    const c2 = ctl(p3, p2, p1, d3, d2)
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return d
}

/** One round loop-the-loop (the reel has a single big one), entered from the top. */
function loop(c: Pt, r: number, dir: 1 | -1): Pt[] {
  return Array.from({ length: 9 }, (_, k) => {
    const a = -Math.PI / 2 + dir * (k / 8) * Math.PI * 2 + dir * 0.35
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.92] as Pt
  })
}

export function Steps() {
  const wrap = useRef<HTMLDivElement>(null)
  const path = useRef<SVGPathElement>(null)
  const tip = useRef<SVGGElement>(null)
  const [d, setD] = useState('')
  const [box, setBox] = useState({ w: 1, h: 1 })
  const [on, setOn] = useState(-1)
  const [railOn, setRailOn] = useState(false)

  // Build the line from where the nodes and the lanyard actually sit, so it
  // fits any width. Re-run on resize.
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const build = () => {
      const r = el.getBoundingClientRect()
      const w = r.width
      const h = el.offsetHeight
      const at = (q: Element | null): Pt => {
        if (!q) return [w / 2, h / 2]
        const b = q.getBoundingClientRect()
        return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]
      }
      const nodes = Array.from(el.querySelectorAll('.rl-step__node')).map(at)
      const phone = w < 700
      const pts: Pt[] = []
      if (phone) {
        // phones: the line keeps to a right-hand gutter so it never crosses the words
        pts.push([w - 30, -140], [w - 26, 40])
        nodes.forEach((n, i) => {
          pts.push(n)
          const next = nodes[i + 1]
          // one soft swing out to the gutter between nodes
          if (next) pts.push([w - 18, n[1] + (next[1] - n[1]) * 0.5])
        })
      } else {
        pts.push([w * 0.62, -140], [w * 0.6, 40])
        const head = el.querySelector('.rl-steps__head')
        const headBottom = head ? head.getBoundingClientRect().bottom - r.top : 300
        // first long sweep under the heading, then in to node 1
        pts.push([w * 0.7, headBottom * 0.6])
        if (nodes[0]) pts.push([w * 0.4, nodes[0][1] - 150])
        // Each step's card sits to the right of its node and fills the gap to
        // the next node, so the line keeps to the open space (never hidden
        // behind a card, which read as a broken line).
        let looped = false
        nodes.forEach((n, i) => {
          pts.push(n)
          const next = nodes[i + 1]
          if (!next) return
          const gap = next[1] - n[1]
          if (next[0] < n[0] - 40) {
            // to a node further left: sweep down the open space left of this card
            const free = n[0] - 40
            if (!looped) {
              // the reel's single big round loop, in that open space
              looped = true
              const rr = Math.min(90, w * 0.06)
              const c: Pt = [Math.max(rr + 20, free - w * 0.17), n[1] + gap * 0.42]
              pts.push([c[0] + rr * 0.9, c[1] - rr * 1.5])
              pts.push(...loop(c, rr, -1))
              pts.push([c[0] - rr * 0.6, c[1] + rr * 1.9])
            } else {
              pts.push([free - w * 0.12, n[1] + gap * 0.4])
              pts.push([next[0] + w * 0.02, n[1] + gap * 0.78])
            }
          } else {
            // to a node further right: down the left margin, then under this card into the node
            pts.push([Math.max(30, n[0] - w * 0.11), n[1] + gap * 0.45])
            pts.push([(n[0] + next[0]) / 2 - w * 0.04, next[1] + 70])
          }
        })
      }
      // out of the green into the founder: one wide loop, then the rail
      const rail = el.querySelector('.rl-lanyard__pin')
      const last = nodes[nodes.length - 1] ?? [w / 2, h / 2]
      const greenEnd = (el.querySelector('.rl-steps') as HTMLElement | null)?.offsetHeight ?? h * 0.6
      const pin = at(rail)
      pts.push([last[0], greenEnd - 40])
      pts.push([w * (phone ? 0.5 : 0.36), greenEnd + 70])
      pts.push([w * (phone ? 0.34 : 0.22), greenEnd + 150])
      pts.push([w * (phone ? 0.16 : 0.1), greenEnd + 70])
      pts.push([w * (phone ? 0.3 : 0.24), greenEnd + 30])
      pts.push([pin[0] - w * 0.18, pin[1] + 4])
      pts.push(pin)
      pts.push([w + 60, pin[1] - 8])
      setBox({ w, h })
      setD(spline(pts))
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Scroll: the tip of the line stays near 62% of the viewport height.
  useEffect(() => {
    const el = wrap.current
    const p = path.current
    if (!el || !p || !d) return
    const len = p.getTotalLength()
    const N = 600
    const lens: number[] = []
    const maxY: number[] = []
    // m maps scroll to length. A plain running max of y stays flat wherever
    // the path climbs or runs sideways (the loop, the approach into a node),
    // so that whole stretch was drawn in one frame. Letting m creep forward
    // by CREEP per px of path spreads those stretches over the scroll.
    const CREEP = 0.4
    const step = len / N
    let m = -Infinity
    for (let i = 0; i <= N; i++) {
      const l = (len * i) / N
      const pt = p.getPointAtLength(l)
      m = Math.max(m + CREEP * step, pt.y)
      lens.push(l)
      maxY.push(m)
    }
    const nodeL = Array.from(el.querySelectorAll('.rl-step__node')).map((n) => {
      const b = n.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      const ny = b.top - r.top + b.height / 2
      const i = maxY.findIndex((y) => y >= ny - 2)
      return lens[Math.max(0, i)]
    })
    const railL = len * 0.965
    p.style.strokeDasharray = `${len} ${len}`
    const draw = (l: number) => {
      p.style.strokeDashoffset = String(len - l)
      if (tip.current) {
        const pt = p.getPointAtLength(l)
        tip.current.setAttribute('transform', `translate(${pt.x} ${pt.y}) rotate(${l * 0.24})`)
        tip.current.style.opacity = l > 0 && l < railL ? '1' : '0'
      }
      let k = -1
      nodeL.forEach((nl, i) => {
        if (l >= nl - 4) k = i
      })
      setOn(k)
      setRailOn(l >= railL)
    }
    if (reduced()) {
      draw(len)
      return
    }
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: () => {
        const r = el.getBoundingClientRect()
        const target = window.innerHeight * 0.62 - r.top
        let lo = 0
        let hi = N
        while (lo < hi) {
          const mid = (lo + hi) >> 1
          if (maxY[mid] < target) lo = mid + 1
          else hi = mid
        }
        draw(lens[Math.min(N, lo)])
      },
    })
    st.update()
    return () => st.kill()
  }, [d])

  return (
    <div className="rl-linestory" ref={wrap}>
      <svg className="rl-line" viewBox={`0 0 ${box.w} ${box.h}`} width={box.w} height={box.h} aria-hidden="true">
        {/* One crisp stroke like the reel, no blur filter: the line is redrawn
            every scroll frame and a filter re-blurs the whole path each time. */}
        <path ref={path} d={d} className="rl-line__lime" />
        <g ref={tip} opacity="0">
          <path fill="var(--lime)" stroke="#153828" strokeWidth="2" d="M0-21 5-9 15-15 9-5 21 0 9 5 15 15 5 9 0 21-5 9-15 15-9 5-21 0-9-5-15-15-5-9Z" />
          <circle r="4" fill="#153828" />
        </g>
      </svg>

      <section className="rl-steps" id="process">
        <Shader frag={CONTOUR} className="rl-steps__contour" />
        <div className="rl-steps__head">
          <h2 className="rl-h2 rl-h2--light">
            {reelSteps.title[0]}
            <br />
            <Marked kind="squiggle">{reelSteps.title[1]}</Marked>
          </h2>
          <p>{reelSteps.body}</p>
          <TextLink href={reelSteps.link.href} label={reelSteps.link.label} className="rl-tlink--lime" />
        </div>
        <ol className="rl-steps__list">
          {reelSteps.steps.map((s, i) => (
            <li key={s.title} className={`rl-step rl-step--${i % 2 ? 'l' : 'r'}${on >= i ? ' is-on' : ''}`}>
              <span className="rl-step__node">
                <StepIcon name={s.icon} />
              </span>
              <div className="rl-step__text">
                <span className="rl-fig">{String(i + 1).padStart(2, '0')}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
                <figure className={`rl-step__fig${s.shot.endsWith('.png') ? ' is-photo' : ''}`}>
                  <img src={s.shot} alt={`${s.title} console screen`} loading="lazy" className="rl-step__shot" />
                  <span
                    className="rl-callout"
                    aria-hidden="true"
                    style={{ left: `${s.note.x}%`, top: `${s.note.y}%`, width: `${s.note.w}%`, height: `${s.note.h}%` }}
                  >
                    <Mark kind="circle" className="rl-callout__mark" />
                    <span className={`rl-callout__tag${s.note.y > 55 ? ' rl-callout__tag--up' : ''}`}>{s.note.t}</span>
                  </span>
                </figure>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Founder railOn={railOn} />
    </div>
  )
}
