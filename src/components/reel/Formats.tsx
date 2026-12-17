'use client'

/* The formats RivinityADS serves, each drawn as a real creative using the
   ad tester's two sample advertisers (Nila Botanics, LedgerLeaf). The units
   are exported so other pages can drop them into real slots. */

const NILA = { brand: 'Nila Botanics', head: 'A brighter routine, made simple', cta: 'Shop Now' }
const LEDGER = { brand: 'LedgerLeaf', head: 'Get every invoice out on time', cta: 'Get Started' }

export const PHOTO = {
  nila: '/reel/photos/serum-jar.jpg',
  ledger: '/reel/photos/laptop-desk.jpg',
}

/** The creative's image: a real photograph (CC0, see public/reel/photos/CREDITS.md). */
export function Art({ tone, src }: { tone: 'nila' | 'ledger'; src?: string }) {
  return (
    <span className={`rl-art rl-art--${tone}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src ?? PHOTO[tone]} alt="" loading="lazy" draggable={false} />
    </span>
  )
}

export const NativeUnit = () => (
  <div className="rl-fmt__unit rl-u-native">
    <Art tone="nila" />
    <span className="rl-fmt__body">
      <b>{NILA.head}</b>
      <small>Sponsored by {NILA.brand}</small>
    </span>
  </div>
)
export const DisplayUnit = () => (
  <div className="rl-fmt__unit rl-u-display">
    <Art tone="ledger" />
    <b>{LEDGER.head}</b>
    <span className="rl-fmt__cta">{LEDGER.cta}</span>
  </div>
)
export const VideoUnit = () => (
  <div className="rl-fmt__unit rl-u-video">
    <Art tone="nila" />
    <span className="rl-fmt__play" />
    <span className="rl-fmt__bar">
      <i />
    </span>
  </div>
)
export const PushUnit = () => (
  <div className="rl-fmt__unit rl-u-push">
    <span className="rl-fmt__icon">L</span>
    <span className="rl-fmt__body">
      <b>{LEDGER.brand}</b>
      <small>{LEDGER.head}</small>
    </span>
  </div>
)
export const BannerUnit = () => (
  <div className="rl-fmt__unit rl-u-banner">
    <Art tone="nila" />
    <b>{NILA.head}</b>
    <span className="rl-fmt__cta">{NILA.cta}</span>
  </div>
)
export const SocialUnit = () => (
  <div className="rl-fmt__unit rl-u-social">
    <span className="rl-fmt__icon rl-fmt__icon--n">N</span>
    <span className="rl-fmt__bubble">{NILA.head}</span>
  </div>
)

export function Formats({ label }: { label: string }) {
  return (
    <div className="rl-formats">
      <p className="rl-meta">{label}</p>
      <ul className="rl-formats__row">
        <li className="rl-fmt rl-fmt--native">
          <NativeUnit />
          <p>Native 1.91:1</p>
        </li>
        <li className="rl-fmt rl-fmt--display">
          <DisplayUnit />
          <p>Display 300x250</p>
        </li>
        <li className="rl-fmt rl-fmt--video">
          <VideoUnit />
          <p>Video 16:9</p>
        </li>
        <li className="rl-fmt rl-fmt--push">
          <PushUnit />
          <p>Push</p>
        </li>
        <li className="rl-fmt rl-fmt--banner">
          <BannerUnit />
          <p>Banner 728x90</p>
        </li>
        <li className="rl-fmt rl-fmt--social">
          <SocialUnit />
          <p>Social bar</p>
        </li>
      </ul>
    </div>
  )
}
