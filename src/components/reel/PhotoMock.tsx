'use client'

/* eslint-disable @next/next/no-img-element -- photos and screenshots placed by transform */
import { useEffect, useRef } from 'react'

type Pt = [number, number]

/** Real photos (CC0) with the screen corners measured as fractions of the photo. */
export const SCENES = {
  macbook: { src: '/reel/photos/home-office.jpg', ar: 1600 / 1066, screen: [[0.5225, 0.0619], [0.8188, 0.1839], [0.715, 0.5291], [0.4163, 0.3565]] as Pt[] },
  whiteLaptop: { src: '/reel/photos/white-laptop-flowers.jpg', ar: 1600 / 1066, screen: [[0.3038, 0.2064], [0.6163, 0.2458], [0.585, 0.5872], [0.285, 0.4728]] as Pt[] },
  topDesk: { src: '/reel/photos/laptop-top.jpg', ar: 1600 / 1060, screen: [[0.3188, 0.183], [0.6463, 0.183], [0.645, 0.4189], [0.32, 0.4189]] as Pt[] },
  topPhone: { src: '/reel/photos/laptop-top.jpg', ar: 1600 / 1060, screen: [[0.8413, 0.5453], [0.9188, 0.5453], [0.92, 0.7604], [0.8425, 0.7623]] as Pt[] },
} as const
export type SceneId = keyof typeof SCENES

/** Solve the 3x3 projective map taking the w x h rectangle onto quad q, as a CSS matrix3d. */
function matrix3d(w: number, h: number, q: Pt[]) {
  const src: Pt[] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ]
  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i]
    const [u, v] = q[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y])
    b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y])
    b.push(v)
  }
  // Gaussian elimination
  const n = 8
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    ;[b[c], b[p]] = [b[p], b[c]]
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c]
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]
      b[r] -= f * b[c]
    }
  }
  const m: number[] = new Array(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]
    for (let k = r + 1; k < n; k++) s -= A[r][k] * m[k]
    m[r] = s / A[r][r]
  }
  const [a, bb, c, d, e, f, g, i] = m
  return `matrix3d(${a},${d},0,${g},${bb},${e},0,${i},0,0,1,0,${c},${f},0,1)`
}

/**
 * A real photo with a console screenshot fitted onto its screen in
 * perspective. `zoom`/`focus` crop into the photo (focus = fraction of the
 * photo to centre on) so the same photo works in tall or wide cards.
 */
export function PhotoMock({
  scene,
  shot,
  zoom = 1,
  focus = [0.5, 0.5],
  className = '',
  eager = false,
}: {
  eager?: boolean
  scene: SceneId
  shot: string
  zoom?: number
  focus?: Pt
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const scr = useRef<HTMLImageElement>(null)
  const S = SCENES[scene]

  useEffect(() => {
    const el = box.current
    const st = stage.current
    const im = scr.current
    if (!el || !st || !im) return
    const fit = () => {
      const W = el.clientWidth
      const H = el.clientHeight
      // stage = the whole photo, scaled to cover the box, then zoomed about the focus point
      const cover = Math.max(W, H * S.ar)
      const pw = cover * zoom
      const ph = pw / S.ar
      let x = W / 2 - focus[0] * pw
      let y = H / 2 - focus[1] * ph
      x = Math.min(0, Math.max(W - pw, x))
      y = Math.min(0, Math.max(H - ph, y))
      st.style.width = `${pw}px`
      st.style.height = `${ph}px`
      st.style.transform = `translate(${x}px, ${y}px)`
      const q = S.screen.map(([u, v]) => [u * pw, v * ph] as Pt)
      const w = 1000
      const hh = Math.round(w / ((Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) || 1) / (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) || 1)))
      im.style.width = `${w}px`
      im.style.height = `${hh}px`
      im.style.transform = matrix3d(w, hh, q)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [S, zoom, focus])

  return (
    <div className={`rl-pm ${className}`} ref={box} aria-hidden="true">
      <div className="rl-pm__stage" ref={stage}>
        <img className="rl-pm__photo" src={S.src} alt="" loading={eager ? "eager" : "lazy"} draggable={false} />
        <img className="rl-pm__screen" ref={scr} src={shot} alt="" loading={eager ? "eager" : "lazy"} draggable={false} />
        <span className="rl-pm__glare" />
      </div>
    </div>
  )
}

const LAPTOPS: { scene: SceneId; focus: Pt }[] = [
  { scene: 'macbook', focus: [0.6, 0.32] },
  { scene: 'whiteLaptop', focus: [0.45, 0.4] },
  { scene: 'topDesk', focus: [0.48, 0.34] },
]

/** Pick a photographed device for a console screenshot: phones on the desk phone, the rest on the laptops. */
export function DeviceShot({ kind, src, i, zoom = 1.08, eager = false }: { kind: string; src: string; i: number; zoom?: number; eager?: boolean }) {
  if (kind === 'phone') return <PhotoMock scene="topPhone" shot={src} zoom={zoom * 2.2} focus={[0.86, 0.64]} eager={eager} />
  const l = LAPTOPS[i % LAPTOPS.length]
  return <PhotoMock scene={l.scene} shot={src} zoom={zoom} focus={l.focus} eager={eager} />
}
