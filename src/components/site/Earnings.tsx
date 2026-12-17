'use client'

import { useEffect, useRef } from 'react'
import { mockPublisherBalance, mockPublisherPaymentMethods, publisherAdFormats } from '@/data/publisher'
import { gsap, reduced, TextLink } from '@/components/reel/kit'
import { Mark, Marked } from '@/components/reel/Mark'

// Sample week for the chart (the console's earnings tables start empty).
const WEEK = [
  ['Mon', 132],
  ['Tue', 158],
  ['Wed', 141],
  ['Thu', 196],
  ['Fri', 224],
  ['Sat', 188],
  ['Sun', 206],
] as const
const MAX = 240
const balance = Number(mockPublisherBalance.replace(/[^\d.]/g, ''))

/** Earnings as a ledger: the balance counts up while a sample week of bars rises. */
export function Earnings() {
  const box = useRef<HTMLElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = box.current
    const n = num.current
    if (!el || !n) return
    const fmt = (v: number) => '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    if (reduced()) {
      n.textContent = fmt(balance)
      el.style.setProperty('--p', '1')
      return
    }
    const o = { v: 0 }
    const tw = gsap.to(o, {
      v: 1,
      ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 75%', end: 'center 50%', scrub: 0.6 },
      onUpdate: () => {
        n.textContent = fmt(o.v * balance)
        el.style.setProperty('--p', String(o.v))
      },
    })
    return () => {
      tw.scrollTrigger?.kill()
      tw.kill()
    }
  }, [])
  return (
    <section className="rl-earn" ref={box} aria-labelledby="rl-earn-h">
      <div className="rl-earn__text">
        <h2 id="rl-earn-h" className="rl-h2">
          Watch the slots
          <br />
          <Marked>turn into a balance.</Marked>
        </h2>
        <p>Earnings by day, website and placement in the publisher console, then paid out by UPI or bank transfer.</p>
        <TextLink href="/publisher/earnings" label="Open earnings" />
      </div>
      <div className="rl-earn__card">
        <div className="rl-earn__top">
          <span className="rl-meta">Balance, sample account</span>
          <span className="rl-earn__numwrap">
            <span className="rl-earn__num rl-fig" ref={num}>
              {mockPublisherBalance}
            </span>
            <Mark kind="circle" className="rl-earn__mark" />
          </span>
        </div>
        <div className="rl-earn__chart" role="img" aria-label="Sample week of earnings, rising toward the weekend">
          {WEEK.map(([d, v], i) => (
            <span key={d} className="rl-earn__col">
              <span className="rl-earn__bar" style={{ ['--h' as string]: v / MAX, ['--i' as string]: i }} />
              <span className="rl-earn__day">{d}</span>
            </span>
          ))}
        </div>
        <div className="rl-earn__foot">
          <span className="rl-earn__group">
            <span className="rl-meta">Paid out by</span>
            {mockPublisherPaymentMethods.map((m) => (
              <span key={m.value} className="rl-earn__chip">
                {m.label}
              </span>
            ))}
          </span>
          <span className="rl-earn__group">
            <span className="rl-meta">Formats</span>
            {publisherAdFormats.map((f) => (
              <span key={f} className="rl-earn__chip rl-earn__chip--ghost">
                {f}
              </span>
            ))}
          </span>
        </div>
      </div>
    </section>
  )
}
