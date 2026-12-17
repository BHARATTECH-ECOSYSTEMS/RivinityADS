'use client'

import { useEffect, useRef, useState } from 'react'
import { reelBoard } from '@/data/reel'
import { reduced, TextLink, useReveal } from './kit'
import { Mark, Marked } from './Mark'

const W = [14, 16, 14, 8] // characters per column
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.:'

type Row = [string, string, string, string]

const pick = <T,>(a: readonly T[], k: number) => a[((k % a.length) + a.length) % a.length]
const rowAt = (r: number, beat: number): Row => [
  pick(reelBoard.slots, r + beat * 3),
  pick(reelBoard.formats, r * 2 + beat),
  pick(reelBoard.regions, r + beat * 2),
  pick(reelBoard.statuses, r * 3 + beat),
]

/** One flap cell: on change it riffles through a few glyphs, then lands. */
function Cell({ ch, hot }: { ch: string; hot: boolean }) {
  const [shown, setShown] = useState(ch)
  const [flip, setFlip] = useState(0)
  useEffect(() => {
    if (ch === shown) return
    let n = reduced() ? 1 : 2 + Math.floor(Math.random() * 4)
    const t = setInterval(() => {
      n -= 1
      setShown(n <= 0 ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])
      setFlip((f) => f + 1)
      if (n <= 0) clearInterval(t)
    }, 62)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ch])
  return (
    <span className={`rl-flap${hot ? ' is-hot' : ''}`}>
      <span key={flip} className="rl-flap__c">
        {shown === ' ' ? ' ' : shown}
      </span>
    </span>
  )
}

function Field({ text, width, hot }: { text: string; width: number; hot?: boolean }) {
  const chars = text.toUpperCase().padEnd(width, ' ').slice(0, width).split('')
  return (
    <span className="rl-board__field" aria-hidden="true">
      {chars.map((c, i) => (
        <Cell key={i} ch={c} hot={!!hot} />
      ))}
    </span>
  )
}

export function LiveBoard() {
  const ROWS = 5
  const [beats, setBeats] = useState<number[]>(() => Array.from({ length: ROWS }, () => 0))
  const [paused, setPaused] = useState(false)
  const [hold, setHold] = useState(false)
  const [seen, setSeen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const head = useReveal<HTMLDivElement>({ selector: '.rl-rv' })

  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // one row re-flips every 1.6 s, walking down the board
  useEffect(() => {
    if (!seen || paused || hold || reduced()) return
    let r = 0
    const t = setInterval(() => {
      setBeats((b) => b.map((v, i) => (i === r ? v + 1 : v)))
      r = (r + 1) % ROWS
    }, 1600)
    return () => clearInterval(t)
  }, [seen, paused, hold])

  const rows = beats.map((b, r) => rowAt(r, b))
  return (
    <section className="rl-board" aria-labelledby="rl-board-h">
      <div className="rl-board__head" ref={head}>
        <h2 id="rl-board-h" className="rl-h2 rl-rv">
          {reelBoard.title[0]}
          <br />
          <Marked>{reelBoard.title[1]}</Marked>
        </h2>
        <div className="rl-board__aside rl-rv">
          <p>{reelBoard.body}</p>
          <TextLink href={reelBoard.link.href} label={reelBoard.link.label} />
        </div>
      </div>

      <div
        className="rl-board__panel"
        ref={box}
        onPointerEnter={() => setHold(true)}
        onPointerLeave={() => setHold(false)}
        onFocus={() => setHold(true)}
        onBlur={() => setHold(false)}
      >
        <div className="rl-board__row rl-board__row--head" aria-hidden="true">
          {reelBoard.cols.map((c, i) => (
            <span key={c} className="rl-board__col" style={{ ['--w' as string]: W[i] }}>
              {c}
            </span>
          ))}
        </div>
        {rows.map((row, r) => (
          <div key={r} className="rl-board__row">
            {row.map((v, i) => (
              <span key={i} className={`rl-board__col rl-board__col--${i}`} style={{ ['--w' as string]: W[i] }}>
                <Field text={v} width={W[i]} hot={i === 3 && (v === 'Serving' || v === 'Live')} />
              </span>
            ))}
          </div>
        ))}
        {/* the same rows as plain text for screen readers */}
        <table className="sr-only">
          <caption>{reelBoard.note}</caption>
          <thead>
            <tr>
              {reelBoard.cols.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((v, i) => (
                  <td key={i}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="rl-board__foot">
          <span className="rl-meta">{reelBoard.note}</span>
          <button type="button" className="rl-pause rl-pause--dark" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? 'Play the board' : 'Pause the board'}
          </button>
        </div>
      </div>
    </section>
  )
}
