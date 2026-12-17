'use client'

import { useEffect, useRef, useState } from 'react'
import { BannerUnit, DisplayUnit, NativeUnit, VideoUnit } from '@/components/reel/Formats'
import { Mark, Marked } from '@/components/reel/Mark'

// Only sizes the console and the ad tester actually name.
const SIZES = [
  { id: 'banner', name: 'Banner', w: 728, h: 90, label: '728 × 90', U: BannerUnit },
  { id: 'display', name: 'Display', w: 300, h: 250, label: '300 × 250', U: DisplayUnit },
  { id: 'native', name: 'Native', w: 1200 / 2.4, h: 628 / 2.4, label: '1200 × 628 (1.91:1)', U: NativeUnit },
  { id: 'video', name: 'Video', w: 480, h: 270, label: '16:9', U: VideoUnit },
] as const

/** Each placement drawn to scale with pencil dimension lines; hover fills it with its creative. */
export function Sizes() {
  const box = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <section className={`rl-sizes${seen ? ' is-seen' : ''}`} ref={box} aria-labelledby="rl-sizes-h">
      <div className="rl-sizes__head">
        <h2 id="rl-sizes-h" className="rl-h2">
          Sizes,
          <br />
          drawn <Marked kind="circle">to scale.</Marked>
        </h2>
        <p>Every placement at its true proportion against the others, filled with a sample creative.</p>
      </div>
      <div className="rl-sizes__board">
        {SIZES.map(({ id, name, w, h, label, U }, i) => (
          <figure key={id} className={`rl-size rl-size--${id}`} style={{ ['--w' as string]: w, ['--h' as string]: h, ['--i' as string]: i }} tabIndex={0}>
            <div className="rl-size__box">
              <span className="rl-size__fill" aria-hidden="true">
                <U />
              </span>
              <span className="rl-size__dim rl-size__dim--w" aria-hidden="true">
                <i />
              </span>
              <span className="rl-size__dim rl-size__dim--h" aria-hidden="true">
                <i />
              </span>
            </div>
            <figcaption>
              <b>{name}</b>
              <span className="rl-size__label">{label}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
