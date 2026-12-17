'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ChevronRight, Pause, Play } from 'lucide-react'

const STEP_MS = 3400

const STEPS = [
  { label: 'Fund', caption: 'Fund instantly by UPI, card or wallet.' },
  { label: 'Target', caption: 'Pick the city or region you want to reach.' },
  { label: 'Pay publishers', caption: 'Your ad runs on publisher sites, and they are paid directly.' },
] as const

/* -------------------------------------------------------------------------- */
/*  Dot map: continents drawn as ellipses on a 16 x 9 grid.                   */
/* -------------------------------------------------------------------------- */

const COLS = 16
const ROWS = 9
const LAND = [
  { cx: 3.5, cy: 3, rx: 3, ry: 2.5 }, // North America
  { cx: 4.8, cy: 6.6, rx: 1.2, ry: 1.8 }, // South America
  { cx: 8.3, cy: 2.3, rx: 1.5, ry: 1.2 }, // Europe
  { cx: 8.5, cy: 5.6, rx: 1.6, ry: 2.2 }, // Africa
  { cx: 11.6, cy: 3, rx: 3.2, ry: 2.2 }, // Asia
  { cx: 13.6, cy: 6.9, rx: 1.2, ry: 0.9 }, // Australia
]
const DOTS = Array.from({ length: COLS * ROWS }, (_, i) => ({ c: i % COLS, r: Math.floor(i / COLS) })).filter(
  ({ c, r }) => LAND.some((b) => ((c - b.cx) / b.rx) ** 2 + ((r - b.cy) / b.ry) ** 2 <= 1),
)

const CITIES = [
  { name: 'New York', x: 4.6, y: 3.2 },
  { name: 'London', x: 8.2, y: 2.1 },
  { name: 'Mumbai', x: 11.2, y: 4.2 },
]

const pct = (value: number, total: number) => `${((value * 10 + 5) / total) * 100}%`

/* -------------------------------------------------------------------------- */
/*  The three illustrations                                                   */
/* -------------------------------------------------------------------------- */

function WalletArt({ active, reduce }: { active: boolean; reduce: boolean }) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl bg-[var(--ra-dark)] p-3 text-white">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-medium text-white">Balance</span>
        <motion.span
          animate={{ scale: active ? 1 : 0, opacity: active ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 18, delay: active && !reduce ? 0.5 : 0 }}
          className="grid size-4 place-items-center rounded-full bg-[var(--ra-green-on-dark)] text-black"
        >
          <Check size={10} strokeWidth={3} aria-hidden="true" />
        </motion.span>
      </div>
      <p className="text-lg font-semibold tabular-nums tracking-tight @md:text-xl">₹50,000</p>
      <div className="flex flex-wrap gap-1">
        {['UPI', 'Card', 'Wallet'].map((method, i) => (
          <motion.span
            key={method}
            animate={{ opacity: active ? 1 : 0.4, y: active ? 0 : 3 }}
            transition={{ duration: 0.35, delay: active && !reduce ? i * 0.16 : 0 }}
            className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-black"
          >
            {method}
          </motion.span>
        ))}
      </div>
    </div>
  )
}

function MapArt({ active, cityIndex, reduce }: { active: boolean; cityIndex: number; reduce: boolean }) {
  const city = CITIES[cityIndex]
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-black/8 bg-white p-2">
      <div className="relative aspect-[16/9] w-full">
        <svg viewBox={`0 0 ${COLS * 10} ${ROWS * 10}`} aria-hidden="true" className="absolute inset-0 size-full">
          {DOTS.map(({ c, r }) => (
            <circle key={`${c}-${r}`} cx={c * 10 + 5} cy={r * 10 + 5} r={2} className="fill-black/12" />
          ))}
        </svg>
        {CITIES.map((item, i) => {
          const isTarget = active && i === cityIndex
          return (
            <span
              key={item.name}
              style={{ left: pct(item.x, COLS * 10), top: pct(item.y, ROWS * 10) }}
              className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center"
            >
              {isTarget && !reduce && (
                <motion.span
                  aria-hidden="true"
                  initial={{ scale: 1, opacity: 0.5 }}
                  animate={{ scale: 4.5, opacity: 0 }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                  className="col-start-1 row-start-1 size-2.5 rounded-full bg-transparent"
                />
              )}
              <span
                className={`col-start-1 row-start-1 block rounded-full transition-all duration-300 ${
                  isTarget ? 'size-2.5 bg-[var(--ra-green)]' : 'size-1.5 bg-black/45'
                }`}
              />
              {isTarget && (
                <span className="absolute bottom-full mb-1 whitespace-nowrap rounded-full bg-[var(--ra-ink)] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                  {item.name}
                </span>
              )}
            </span>
          )
        })}
      </div>
      <p className="text-[10px] text-[var(--ra-ink-secondary)]">
        Targeting: <span className="font-semibold text-[var(--ra-ink)]">{active ? city.name : 'any city'}</span>
      </p>
    </div>
  )
}

function PublisherArt({ active, reduce }: { active: boolean; reduce: boolean }) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-black/8 bg-white p-2.5">
      <div aria-hidden="true" className="space-y-1">
        <div className="h-2 w-2/3 rounded bg-black/12" />
        <div className="h-1.5 w-full rounded bg-black/8" />
      </div>
      <div className="relative mt-2 flex-1 overflow-hidden rounded-lg border border-dashed border-black/20">
        <motion.span
          animate={{ opacity: active ? 0 : 1 }}
          transition={{ duration: reduce ? 0 : 0.4 }}
          className="absolute inset-0 grid place-items-center text-[9px] text-black/45"
        >
          Ad slot
        </motion.span>
        <motion.div
          animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 0.96 }}
          transition={{ duration: 0.4, delay: active && !reduce ? 0.2 : 0 }}
          className="absolute inset-0 flex items-center gap-2 bg-white p-1.5"
        >
          <span aria-hidden="true" className="aspect-[1.91/1] h-full shrink-0 rounded bg-[var(--ra-green)]" />
          <span className="min-w-0">
            <span className="block text-[8px] text-[var(--ra-ink-secondary)]">Sponsored</span>
            <span className="block text-[10px] font-semibold leading-tight text-[var(--ra-ink)]">Your ad</span>
          </span>
        </motion.div>
        <motion.img
          src="/console-steps/ad-slot.jpg.png"
          alt="Example ad"
          animate={{ opacity: active ? 1 : 0 }}
          transition={{ duration: reduce ? 0 : 0.4 }}
          className="absolute inset-0 size-full rounded-lg object-cover object-center"
        />
      </div>
      <motion.p
        animate={{ opacity: active ? 1 : 0.4 }}
        transition={{ duration: 0.3, delay: active && !reduce ? 0.6 : 0 }}
        className="mt-2 rounded-full bg-black/8 px-2 py-1 text-center text-[10px] font-semibold text-[var(--ra-green)]"
      >
        ₹120 per 1,000 views
      </motion.p>
    </div>
  )
}

/* -------------------------------------------------------------------------- */

function Connector({ fire, runKey }: { fire: boolean; runKey: string }) {
  return (
    <div aria-hidden="true" className="relative hidden w-10 items-center @md:flex">
      <div className="h-px w-full bg-black/12" />
      <ChevronRight size={12} className="absolute -right-1 text-black/45" />
      {fire && (
        <motion.span
          key={runKey}
          initial={{ left: '0%', opacity: 0 }}
          animate={{ left: '100%', opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.9, ease: 'easeInOut' }}
          className="absolute top-1/2 grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black text-[8px] font-bold text-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
        >
          ₹
        </motion.span>
      )}
    </div>
  )
}

function NodeButton({
  index,
  active,
  onSelect,
  children,
}: {
  index: number
  active: boolean
  onSelect: (index: number) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`Step ${index + 1}: ${STEPS[index].label}`}
      onClick={() => onSelect(index)}
      className={`flex flex-col rounded-2xl p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] ${
        active ? 'bg-black/8 ring-1 ring-black/20' : 'hover:bg-black/8'
      }`}
    >
      <div className="h-40 w-full @md:h-44">{children}</div>
      <span className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--ra-ink)]">
        <span
          className={`grid size-4 place-items-center rounded-full text-[10px] font-bold ${
            active ? 'bg-black text-white' : 'bg-black/12 text-black/60'
          }`}
        >
          {index + 1}
        </span>
        {STEPS[index].label}
      </span>
    </button>
  )
}

/* -------------------------------------------------------------------------- */

export function HeroComposer() {
  const reduce = useReducedMotion() ?? false
  const [step, setStep] = useState(0)
  const [loop, setLoop] = useState(0)
  const [playing, setPlaying] = useState(true)
  const auto = playing && !reduce
  const cityIndex = loop % CITIES.length
  const runKey = `${loop}-${step}`

  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(() => {
      const next = (step + 1) % STEPS.length
      if (next === 0) setLoop((value) => value + 1)
      setStep(next)
    }, STEP_MS)
    return () => clearTimeout(timer)
  }, [auto, step])

  function select(index: number) {
    setStep(index)
    setPlaying(false)
  }

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="@container mx-auto w-full max-w-[600px] rounded-3xl border border-black/8 bg-white p-4 shadow-[0_16px_45px_rgba(0,0,0,0.08)] sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-[var(--ra-ink)]">From wallet to publisher</h2>
        {!reduce && (
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            aria-label={playing ? 'Pause animation' : 'Play animation'}
            className="grid size-7 place-items-center rounded-full border border-black/8 text-[var(--ra-ink-secondary)] transition-colors hover:bg-black/8 hover:text-[var(--ra-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)]"
          >
            {playing ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 @md:grid-cols-[1fr_auto_1fr_auto_1fr] @md:gap-0">
        <NodeButton index={0} active={step === 0} onSelect={select}>
          <WalletArt active={step === 0} reduce={reduce} />
        </NodeButton>
        <Connector fire={step === 1} runKey={runKey} />
        <NodeButton index={1} active={step === 1} onSelect={select}>
          <MapArt active={step === 1} cityIndex={cityIndex} reduce={reduce} />
        </NodeButton>
        <Connector fire={step === 2} runKey={runKey} />
        <NodeButton index={2} active={step === 2} onSelect={select}>
          <PublisherArt active={step === 2} reduce={reduce} />
        </NodeButton>
      </div>

      <div aria-hidden="true" className="mt-4 flex gap-1.5">
        {STEPS.map((item, i) => (
          <span key={item.label} className="h-1 flex-1 overflow-hidden rounded-full bg-black/12">
            {i < step || (!auto && i === step) ? (
              <span className="block h-full w-full bg-[var(--ra-green)]" />
            ) : i === step ? (
              <motion.span
                key={runKey}
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: STEP_MS / 1000, ease: 'linear' }}
                className="block h-full bg-[var(--ra-green)]"
              />
            ) : null}
          </span>
        ))}
      </div>

      <div className="mt-3 min-h-[3rem]" aria-live={auto ? 'off' : 'polite'}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={step}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="text-base font-semibold leading-snug text-[var(--ra-ink)]"
          >
            {STEPS[step].caption}
          </motion.p>
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
