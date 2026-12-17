'use client'

/* eslint-disable @next/next/no-img-element -- decorative console screenshots placed in 3D by CSS */
import { useEffect, useRef } from 'react'
import { SiteShell } from '@/components/reel/SiteShell'
import { Go, reduced, TextLink } from '@/components/reel/kit'
import { Faq } from '@/components/reel/Faq'
import { Cta } from '@/components/reel/Cta'
import { reelFooter, reelHero, reelNav } from '@/data/reel'
import { mockSupportCategories } from '@/data/support'
import './contact.css'

// The console's own screens, repeated around the sphere.
const SHOTS = ['campaigns', 'reports', 'traffic-chart', 'ad-tester', 'publisher_earnings', 'admin', 'campaigns_new', 'finance', 'publisher_placements', 'admin_campaigns']
// Latitude of each ring, in degrees. No ring sits on the equator, so the band behind the text stays clear.
const ROWS = [-54, -32, -11, 11, 32, 54]
const COLS = 12 // tiles per ring

const TILES = ROWS.flatMap((lat, r) =>
  Array.from({ length: COLS }, (_, c) => ({
    lat,
    // every other ring is offset by half a step so the tiles read as a weave, not a grid
    lon: (360 / COLS) * (c + (r % 2) * 0.5),
    src: `/reel/${SHOTS[(r * 3 + c) % SHOTS.length]}.jpg`,
  })),
)

/**
 * Contact scene: the visitor stands inside a sphere of console tiles. Only the sphere's own transform
 * changes per frame (one compositor layer), so 55 tiles cost the same as one. It drifts on its own,
 * speeds up while the pointer is on the ticket button, turns with a drag and brings a clicked tile
 * to the front.
 */
function useSphere() {
  const stage = useRef<HTMLDivElement>(null)
  const ball = useRef<HTMLDivElement>(null)
  const cta = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = stage.current
    const sphere = ball.current
    const button = cta.current
    if (!el || !sphere || !button) return
    const still = reduced()

    let yaw = 0 // degrees around the vertical axis
    let pitch = -6
    let vel = 0 // extra yaw speed from a drag, deg per second
    let boost = 0 // 0..1, eases in while the button is hovered
    let hover = false
    let drag: { x: number; y: number; t: number } | null = null
    let moved = 0
    let target: { yaw: number; pitch: number } | null = null
    let hold = 0 // seconds the drift waits after a tile is focused
    let visible = false
    let raf = 0
    let last = 0

    const paint = () => {
      sphere.style.transform = `translateZ(var(--cam)) rotateX(${pitch.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`
    }

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0)
      last = now
      boost += ((hover ? 1 : 0) - boost) * Math.min(1, dt * 3)
      if (target) {
        // ease toward the focused tile along the shortest way round
        const dy = ((((target.yaw - yaw) % 360) + 540) % 360) - 180
        yaw += dy * Math.min(1, dt * 4)
        pitch += (target.pitch - pitch) * Math.min(1, dt * 4)
        if (Math.abs(dy) < 0.1 && Math.abs(target.pitch - pitch) < 0.1) target = null
      } else if (!drag) {
        if (hold > 0) hold -= dt
        else yaw += (4 + boost * 26) * dt
        yaw += vel * dt
        vel *= Math.pow(0.04, dt) // drag momentum fades in about a second
      }
      paint()
      raf = requestAnimationFrame(frame)
    }
    const run = () => {
      if (still || raf || !visible || document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }

    // Radius and camera depth follow the stage size, so the sphere fills a phone and a wide screen alike.
    const size = () => {
      const { width, height } = el.getBoundingClientRect()
      const r = Math.max(width * 0.62, height * 0.9, 420)
      el.style.setProperty('--r', `${r.toFixed(0)}px`)
      el.style.setProperty('--persp', `${(Math.max(width, height) * 0.55).toFixed(0)}px`)
      paint()
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) run()
      else stop()
    })
    io.observe(el)
    const onVis = () => (document.hidden ? stop() : run())
    document.addEventListener('visibilitychange', onVis)

    const enter = () => (hover = true)
    const leave = () => (hover = false)
    button.addEventListener('pointerenter', enter)
    button.addEventListener('pointerleave', leave)
    button.addEventListener('focusin', enter)
    button.addEventListener('focusout', leave)

    const down = (e: PointerEvent) => {
      if (still || e.button !== 0 || button.contains(e.target as Node)) return
      drag = { x: e.clientX, y: e.clientY, t: performance.now() }
      moved = 0
      target = null
      vel = 0
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      const dtm = Math.max(1, performance.now() - drag.t)
      moved += Math.abs(dx) + Math.abs(dy)
      if (moved > 4) el.classList.add('is-dragging')
      yaw -= dx * 0.18
      pitch = Math.max(-30, Math.min(30, pitch + dy * 0.12))
      vel = (-dx * 0.18 * 1000) / dtm
      drag = { x: e.clientX, y: e.clientY, t: performance.now() }
    }
    // The eye sits at the sphere's centre, and there Chrome's 3D hit test misses most tiles (the click
    // lands on the stage). So the clicked tile is found by projecting each tile's corners the way the
    // stage's perspective draws them: sphere centre at the eye, screen distance --persp.
    const tiles = [...sphere.querySelectorAll<HTMLElement>('.ct-tile')]
    const pick = (px: number, py: number) => {
      const box = el.getBoundingClientRect()
      const ox = box.left + box.width / 2
      const oy = box.top + box.height / 2
      const r = parseFloat(el.style.getPropertyValue('--r'))
      const persp = parseFloat(el.style.getPropertyValue('--persp'))
      const view = new DOMMatrix().rotateAxisAngle(1, 0, 0, pitch).rotateAxisAngle(0, 1, 0, yaw)
      return tiles.find((tile) => {
        const hw = tile.offsetWidth / 2
        const hh = tile.offsetHeight / 2
        const m = view
          .rotateAxisAngle(0, 1, 0, -Number(tile.dataset.lon))
          .rotateAxisAngle(1, 0, 0, Number(tile.dataset.lat))
          .translate(0, 0, -r)
        const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => m.transformPoint(new DOMPoint(x, y, 0)))
        if (corners.some((p) => p.z > -1)) return false // at or behind the eye: not drawn
        const q = corners.map((p) => [ox + (p.x * persp) / -p.z, oy + (p.y * persp) / -p.z])
        // inside the projected quad when the point is on the same side of all four edges
        let pos = 0
        let neg = 0
        for (let i = 0; i < 4; i++) {
          const [ax, ay] = q[i]
          const [bx, by] = q[(i + 1) % 4]
          if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) > 0) pos++
          else neg++
        }
        return pos === 0 || neg === 0
      })
    }
    const up = (e: PointerEvent) => {
      if (!drag) return
      drag = null
      el.classList.remove('is-dragging')
      if (moved > 4) return
      // a click, not a drag: bring that tile to the front
      const tile = pick(e.clientX, e.clientY)
      if (!tile) return
      target = { yaw: -Number(tile.dataset.lon), pitch: -Number(tile.dataset.lat) }
      hold = 2.5
      vel = 0
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)

    return () => {
      stop()
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      button.removeEventListener('pointerenter', enter)
      button.removeEventListener('pointerleave', leave)
      button.removeEventListener('focusin', enter)
      button.removeEventListener('focusout', leave)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  return { stage, ball, cta }
}

export function ContactPage() {
  const { stage, ball, cta } = useSphere()
  return (
    <SiteShell>
      <section className="ct-stage" ref={stage}>
        <div className="ct-sphere" ref={ball} aria-hidden="true">
          {TILES.map((t, i) => (
            <div
              key={i}
              className="ct-tile"
              data-lat={t.lat}
              data-lon={t.lon}
              style={{ transform: `rotateY(${-t.lon}deg) rotateX(${t.lat}deg) translateZ(calc(var(--r) * -1))` }}
            >
              <img src={t.src} alt="" draggable={false} decoding="async" loading={Math.abs(t.lat) > 30 ? 'lazy' : 'eager'} />
            </div>
          ))}
        </div>

        <div className="ct-center">
          <h1 className="ct-title">{reelFooter.contactLabel}</h1>
          <p className="ct-note">{reelFooter.note}</p>
          <div className="ct-cta" ref={cta}>
            <Go href={reelFooter.contact.href} className="ct-pill">
              <span className="ct-pill__mark" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
                  <path d="M7 32V16.5C7 9.6 12.6 4 19.5 4S32 9.6 32 16.5V32 M14 32V17.5a5.5 5.5 0 0 1 11 0V24 M20 24l8 8" />
                </svg>
              </span>
              <span className="ct-pill__text">{reelFooter.contact.label}</span>
            </Go>
          </div>
          <TextLink href={reelHero.primary.href} label={reelHero.primary.label} className="ct-alt" />
        </div>
      </section>

      {/* Topics a ticket can be about, straight from the support form's own categories. */}
      <section className="ct-topics" aria-label="Support topics">
        {(['advertiser', 'publisher'] as const).map((role) => {
          const label = reelNav.links.find((l) => l.href === `/${role}s`)?.label ?? role
          return (
            <div key={role} className="ct-topic">
              <h2>{label}</h2>
              <ul>
                {mockSupportCategories[role].map((c) => (
                  <li key={c}>
                    <Go href={reelFooter.contact.href}>
                      {c}
                      <span aria-hidden="true">→</span>
                    </Go>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </section>

      <Faq />
      <Cta band={false} />
    </SiteShell>
  )
}
