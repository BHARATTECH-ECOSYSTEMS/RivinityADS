'use client'

import type { FormatId } from '@/data/site'
import { BannerUnit, DisplayUnit, NativeUnit, PushUnit, SocialUnit } from '@/components/reel/Formats'

/**
 * A publisher's page (a sample news site) with its real ad slots. The page
 * and the ads sit on separate layers at the same coordinates, so a creative
 * lands in its slot. Coordinates are percentages of the frame.
 */
type Box = [number, number, number, number]
export type SlotId = FormatId | 'display'
type Layout = {
  bits: { box: Box; kind: 'mast' | 'nav' | 'head' | 'by' | 'p' | 'list' | 'img'; text?: string }[]
  slots: Partial<Record<SlotId, Box>>
}

const P1 = 'Traders saw steady buying across retail and transport stocks as the week opened, with volumes above the monthly average.'
const P2 = 'Analysts expect the momentum to hold into the results season.'

const DESKTOP: Layout = {
  bits: [
    { box: [4, 10.5, 30, 4.5], kind: 'mast', text: 'The Daily Ledger' },
    { box: [56, 11, 40, 3.5], kind: 'nav', text: 'News|Business|City|Sport' },
    { box: [4, 31.5, 58, 9.5], kind: 'head', text: 'City markets open the week higher' },
    { box: [4, 41, 58, 3], kind: 'by', text: 'Business desk, 4 min read' },
    { box: [4, 45, 58, 20], kind: 'img' },
    { box: [4, 86, 50, 10], kind: 'p', text: P1 },
    { box: [66, 66, 30, 22], kind: 'list', text: 'Most read|Fuel prices hold steady|New metro line opens|Monsoon reaches the coast' },
  ],
  slots: {
    banner: [4, 18, 92, 10.5],
    native: [4, 68, 58, 16],
    display: [66, 31.5, 30, 31],
    push: [64, 9.5, 32, 11],
    social: [56, 87, 40, 8.5],
  },
}

const MOBILE: Layout = {
  bits: [
    { box: [6, 3, 60, 3.4], kind: 'mast', text: 'The Daily Ledger' },
    { box: [6, 18.4, 88, 7.5], kind: 'head', text: 'City markets open the week higher' },
    { box: [6, 27, 88, 17], kind: 'img' },
    { box: [6, 65.5, 88, 9.5], kind: 'p', text: P2 },
  ],
  slots: {
    banner: [6, 9, 88, 7.5],
    native: [6, 47, 88, 16.5],
    display: [14, 76, 72, 16.5],
    push: [4, 1.5, 92, 9],
    social: [6, 94, 88, 4.6],
  },
}

const UNIT: Record<Exclude<SlotId, 'popunder'>, () => React.ReactNode> = {
  banner: BannerUnit,
  native: NativeUnit,
  display: DisplayUnit,
  push: PushUnit,
  social: SocialUnit,
}

const pos = ([x, y, w, h]: Box) => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` })

export function WireSite({
  device = 'desktop',
  show = [],
  slots = true,
  className = '',
}: {
  device?: 'desktop' | 'mobile'
  /** formats currently placed on the page */
  show?: SlotId[]
  /** draw the empty dashed slot outlines */
  slots?: boolean
  className?: string
}) {
  const L = device === 'mobile' ? MOBILE : DESKTOP
  const on = new Set(show)
  return (
    <div className={`ws ws--${device}${on.has('popunder') ? ' has-pop' : ''} ${className}`} aria-hidden="true">
      {/* popunder: a second window opening behind */}
      <div className="ws__pop">
        <div className="ws__popbar" />
        <div className="ws__popad">
          <DisplayUnit />
        </div>
      </div>

      <div className="ws__frame">
        <div className="ws__page">
          <div className="ws__bar">
            <span className="ws__url">
              <svg width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <rect x="2.5" y="5.5" width="7" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.3" />
                <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" stroke="currentColor" strokeWidth="1.3" />
              </svg>
              thedailyledger.example
            </span>
          </div>
          {L.bits.map((b, i) =>
            b.kind === 'img' ? (
              <span key={i} className="ws__img" style={pos(b.box)} />
            ) : b.kind === 'nav' ? (
              <span key={i} className="ws__nav" style={pos(b.box)}>
                {b.text!.split('|').map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </span>
            ) : b.kind === 'list' ? (
              <span key={i} className="ws__list" style={pos(b.box)}>
                {b.text!.split('|').map((t, k) => (k === 0 ? <b key={k}>{t}</b> : <span key={k}>{t}</span>))}
              </span>
            ) : (
              <span key={i} className={`ws__${b.kind}`} style={pos(b.box)}>
                {b.text}
              </span>
            ),
          )}
          {slots &&
            (Object.keys(L.slots) as SlotId[]).map((k) =>
              k === 'push' || k === 'social' ? null : (
                <span key={`s${k}`} className={`ws__slot${on.has(k) ? ' is-filled' : ''}`} style={pos(L.slots[k]!)}>
                  <em>Ad space</em>
                </span>
              ),
            )}
        </div>
        <div className="ws__ads">
          {(Object.keys(L.slots) as Exclude<SlotId, 'popunder'>[]).map((k) => {
            const U = UNIT[k]
            return (
              <div key={k} className={`ws__ad ws__ad--${k}${on.has(k) ? ' is-on' : ''}`} style={pos(L.slots[k]!)}>
                <U />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
