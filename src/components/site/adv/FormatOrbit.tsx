'use client'

import { useEffect, useRef } from 'react'
import { advOrbit as D } from '@/data/advertisers'
import { gsap, ScrollTrigger, Go, Arrow } from '@/components/reel/kit'
import './adv-b.css'

type Key = (typeof D.tiles)[number]['key']

/* One clean drawing per format at its real proportion. No text, no photos. */
const DRAW: Record<Key, React.ReactNode> = {
  native: (
    <span className="adv-fd adv-fd--native">
      <i className="adv-fd__img" />
      <i className="adv-fd__bar" />
      <i className="adv-fd__bar adv-fd__bar--s" />
      <i className="adv-fd__bar adv-fd__bar--xs" />
    </span>
  ),
  display: (
    <span className="adv-fd adv-fd--display">
      <i className="adv-fd__img" />
      <i className="adv-fd__bar" />
      <i className="adv-fd__bar adv-fd__bar--s" />
      <i className="adv-fd__btn" />
    </span>
  ),
  video: (
    <span className="adv-fd adv-fd--video">
      <i className="adv-fd__play" />
      <i className="adv-fd__track">
        <i />
      </i>
    </span>
  ),
  push: (
    <span className="adv-fd adv-fd--push">
      <i className="adv-fd__icon" />
      <span className="adv-fd__lines">
        <i className="adv-fd__bar" />
        <i className="adv-fd__bar adv-fd__bar--s" />
      </span>
    </span>
  ),
  banner: (
    <span className="adv-fd adv-fd--banner">
      <i className="adv-fd__img" />
      <span className="adv-fd__lines">
        <i className="adv-fd__bar" />
        <i className="adv-fd__bar adv-fd__bar--s" />
      </span>
      <i className="adv-fd__btn" />
    </span>
  ),
  social: (
    <span className="adv-fd adv-fd--social">
      <i className="adv-fd__dot" />
      <span className="adv-fd__lines">
        <i className="adv-fd__bar" />
        <i className="adv-fd__bar adv-fd__bar--s" />
      </span>
      <i className="adv-fd__btn" />
    </span>
  ),
}

const DESKTOP = '(min-width: 901px)'
const REDUCED = '(prefers-reduced-motion: reduce)'
/* The reference's orbit, measured from its source: 0.0075 of a lap per second
   from time, 0.42 of a lap across one scroll pass, scale 0.76 at the top to 1
   at the bottom, and the tile nearest the bottom centre is the one being read. */
const LAP_PER_S = 0.0075
const LAP_PER_PASS = 0.42

/** A point at share `u` round a rounded rectangle (half sizes w, h; corner r),
 *  starting at the bottom centre and running clockwise on screen. */
function trackPoint(u: number, w: number, h: number, r: number, out: { x: number; y: number }) {
  const bx = 2 * (w - r)
  const sy = 2 * (h - r)
  const arc = (Math.PI * r) / 2
  let c = (((u % 1) + 1) % 1) * (2 * bx + 2 * sy + 4 * arc)
  const corner = (cx: number, cy: number, a0: number) => {
    const a = a0 + (c / arc) * (Math.PI / 2)
    out.x = cx + Math.cos(a) * r
    out.y = cy + Math.sin(a) * r
  }
  if (c < bx / 2) return void ((out.x = -c), (out.y = h))
  c -= bx / 2
  if (c < arc) return corner(-(w - r), h - r, Math.PI / 2)
  c -= arc
  if (c < sy) return void ((out.x = -w), (out.y = h - r - c))
  c -= sy
  if (c < arc) return corner(-(w - r), -(h - r), Math.PI)
  c -= arc
  if (c < bx) return void ((out.x = -(w - r) + c), (out.y = -h))
  c -= bx
  if (c < arc) return corner(w - r, -(h - r), -Math.PI / 2)
  c -= arc
  if (c < sy) return void ((out.x = w), (out.y = -(h - r) + c))
  c -= sy
  if (c < arc) return corner(w - r, h - r, 0)
  c -= arc
  out.x = w - r - c
  out.y = h
}

export function FormatOrbit() {
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const mm = gsap.matchMedia()
    mm.add({ desk: DESKTOP, still: REDUCED }, (ctx) => {
      const { desk, still } = ctx.conditions as { desk: boolean; still: boolean }
      if (!desk) return
      const card = stage.querySelector<HTMLElement>('.adv-orbit__card')!
      const tiles = [...stage.querySelectorAll<HTMLElement>('.adv-orbit__tile')]
      const canvas = stage.querySelector<HTMLCanvasElement>('.adv-orbit__threads')!
      const pen = canvas.getContext('2d')
      const items = [...stage.querySelectorAll<HTMLElement>('.adv-orbit__live-item')]
      const setT = tiles.map((el) => ({
        x: gsap.quickSetter(el, 'x', 'px'),
        y: gsap.quickSetter(el, 'y', 'px'),
        sx: gsap.quickSetter(el, 'scaleX'),
        sy: gsap.quickSetter(el, 'scaleY'),
      }))
      const tones = tiles.map((el) => getComputedStyle(el).getPropertyValue('--tone').trim() || '#0d4a3d')
      // Per thread: where its tile is, how far it has eased into the "being read"
      // look (0 to 1), and where its dashes are in their loop (0 to 1).
      const tx = tiles.map(() => 0)
      const ty = tiles.map(() => 0)
      const mix = tiles.map(() => 0)
      const flow = tiles.map(() => 0)
      const z = tiles.map(() => '')
      const pt = { x: 0, y: 0 }
      let w = 0
      let h = 0
      let r = 0
      let dpr = 1
      let last = 0
      let progress = 0
      let reading = -1

      const measure = () => {
        const tw = tiles[0].offsetWidth / 2
        const th = tiles[0].offsetHeight / 2
        const cw = card.offsetWidth / 2
        const ch = card.offsetHeight / 2
        w = Math.max(cw + tw + 22, Math.min(0.36 * stage.clientWidth, stage.clientWidth / 2 - tw - 20))
        h = ch + th + 22
        r = 0.42 * Math.min(w, h)
        stage.style.setProperty('--orbit-h', `${Math.ceil(2 * (h + th) + 56)}px`)
        // Two device pixels per CSS pixel is as sharp as a hairline needs; more only costs fill.
        dpr = Math.min(window.devicePixelRatio || 1, 2)
        const cwPx = Math.round(stage.clientWidth * dpr)
        const chPx = Math.round(stage.clientHeight * dpr)
        if (canvas.width !== cwPx) canvas.width = cwPx
        if (canvas.height !== chPx) canvas.height = chPx
      }
      const read = (k: number) => {
        if (k === reading) return
        items.forEach((el, i) => {
          el.classList.toggle('is-past', i !== k && el.classList.contains('is-on'))
          el.classList.toggle('is-on', i === k)
        })
        tiles.forEach((el, i) => el.classList.toggle('is-reading', i === k))
        reading = k
      }
      // Threads: one curve per tile, from the tile to the card's centre. A canvas
      // stroke costs no layout and no style work, unlike moving SVG paths.
      const drawThreads = (time: number) => {
        if (!pen) return
        const dt = still ? 0 : Math.min(0.1, Math.max(0, time - last))
        last = time
        // Eases to the read look in about 0.32 s, the reference's transition.
        const ease = still ? 1 : 1 - Math.exp(-dt / 0.09)
        pen.setTransform(1, 0, 0, 1, 0, 0)
        pen.clearRect(0, 0, canvas.width, canvas.height)
        pen.setTransform(dpr, 0, 0, dpr, canvas.width / 2, canvas.height / 2)
        pen.lineCap = 'round'
        for (let i = 0; i < tiles.length; i++) {
          mix[i] += ((i === reading ? 1 : 0) - mix[i]) * ease
          const m = mix[i]
          // Dashes run tile to card: once every 3.6 s, every 1.4 s on the thread being read.
          flow[i] = (flow[i] + dt / (3.6 - 2.2 * m)) % 1
          const x = tx[i]
          const y = ty[i]
          const cx = 0.35 * x
          const cy = 0.9 * y
          // Curve length for dash spacing: between its chord and its control polygon.
          const len = (2 * Math.hypot(x, y) + Math.hypot(x - cx, y - cy) + Math.hypot(cx, cy)) / 3
          pen.beginPath()
          pen.moveTo(x, y)
          pen.quadraticCurveTo(cx, cy, 0, 0)
          pen.setLineDash([len * (0.006 + 0.006 * m), len * (0.018 - 0.006 * m)])
          pen.lineDashOffset = -0.24 * len * flow[i]
          pen.lineWidth = 1.6 + 0.8 * m
          pen.globalAlpha = 0.7 + 0.3 * m
          pen.strokeStyle = tones[i]
          pen.stroke()
        }
      }
      const frame = (time: number) => {
        const g = still ? 0 : LAP_PER_PASS * progress + time * LAP_PER_S
        let best = -Infinity
        let k = 0
        tiles.forEach((_, i) => {
          trackPoint(i / tiles.length + g, w, h, r, pt)
          const depth = (pt.y / h + 1) / 2
          setT[i].x(pt.x)
          setT[i].y(pt.y)
          setT[i].sx(0.76 + 0.24 * depth)
          setT[i].sy(0.76 + 0.24 * depth)
          const zi = String(Math.round(10 * depth))
          if (z[i] !== zi) tiles[i].style.zIndex = z[i] = zi
          tx[i] = pt.x
          ty[i] = pt.y
          const score = pt.y - 0.6 * Math.abs(pt.x)
          if (score > best) {
            best = score
            k = i
          }
        })
        read(k)
        drawThreads(time)
      }
      const tick = (time: number) => frame(time)

      measure()
      frame(0)
      const ro = new ResizeObserver(() => {
        measure()
        frame(gsap.ticker.time)
      })
      ro.observe(stage)
      ro.observe(card)
      stage.classList.add('is-live')
      if (still) return () => {
        ro.disconnect()
        stage.classList.remove('is-live')
      }

      // Runs on GSAP's clock only while the orbit is on screen.
      const st = ScrollTrigger.create({
        trigger: stage,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => (progress = self.progress),
        onToggle: (self) => {
          stage.classList.toggle('is-idle', !self.isActive)
          if (self.isActive) gsap.ticker.add(tick)
          else gsap.ticker.remove(tick)
        },
      })
      progress = st.progress
      if (st.isActive) gsap.ticker.add(tick)
      else stage.classList.add('is-idle')
      return () => {
        gsap.ticker.remove(tick)
        st.kill()
        ro.disconnect()
        stage.classList.remove('is-live', 'is-idle')
        stage.style.removeProperty('--orbit-h')
        gsap.set(tiles, { clearProps: 'transform,zIndex' })
        ;[...tiles, ...items].forEach((el) => el.classList.remove('is-reading', 'is-on', 'is-past'))
        pen?.setTransform(1, 0, 0, 1, 0, 0)
        pen?.clearRect(0, 0, canvas.width, canvas.height)
      }
    })
    return () => mm.revert()
  }, [])

  return (
    <section className="adv-sec adv-orbit" aria-labelledby="adv-orbit-h">
      <div className="adv-wrap">
        <div className="adv-orbit__stage" ref={stageRef}>
          <canvas className="adv-orbit__threads" aria-hidden="true" />
          <div className="adv-orbit__card adv-glass">
            <p className="adv-eyebrow">{D.eyebrow}</p>
            <h2 className="rl-h2" id="adv-orbit-h">
              {D.title[0]}
              <br />
              {D.title[1]}
            </h2>
            <p className="adv-orbit__body">{D.body}</p>
            <p className="adv-orbit__live">
              <span className="adv-orbit__live-k">
                <i aria-hidden="true" />
                {D.sample.label}
              </span>
              <span className="adv-orbit__live-stack" aria-hidden="true">
                {D.tiles.map((t, i) => (
                  <span key={t.key} className={`adv-orbit__live-item${i === 0 ? ' is-on' : ''}`} data-tone={t.tone}>
                    <b>{t.label}</b>
                    <span>{D.sample.value}</span>
                  </span>
                ))}
              </span>
              <span className="adv-orbit__live-sr">{D.sample.value}</span>
            </p>
          </div>
          <ul className="adv-orbit__tiles">
            {D.tiles.map((t) => (
              <li key={t.key} className="adv-orbit__tile" data-tone={t.tone}>
                <span className="adv-orbit__frame" aria-hidden="true">
                  {DRAW[t.key]}
                </span>
                <p className="adv-pill">{t.label}</p>
              </li>
            ))}
          </ul>
        </div>

        <ul className="adv-orbit__cols">
          {D.columns.map((c) => (
            <li key={c.title} data-tone={c.tone}>
              <h3>{c.title}</h3>
              <p>{c.body}</p>
            </li>
          ))}
        </ul>
        <div className="adv-orbit__bar">
          <p>
            <strong>{D.bar.strong}</strong> {D.bar.text}
          </p>
          <Go href={D.bar.link.href} className="adv-orbit__link">
            {D.bar.link.label}
            <Arrow />
          </Go>
        </div>
      </div>
    </section>
  )
}
