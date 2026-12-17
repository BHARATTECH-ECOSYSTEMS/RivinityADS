'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { motion, useInView, useReducedMotion } from 'motion/react'
import type { Variants } from 'motion/react'
import { ArrowRight, Check, MousePointer2, ShieldCheck } from 'lucide-react'
import { PLATFORM_FEE_LABEL } from '@/data/landing'
import { useCountUp, useScrollReveal } from '@/components/landing-v2/useScrollReveal'

const CTR = 0.012 // TODO: verify estimator CTR.
const MIN_BUDGET = 5_000
const MAX_BUDGET = 500_000
const BUDGET_STEP = 5_000
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]

const regions = [
  { name: 'North America', cpm: 120, reach: '42M' },
  { name: 'Europe', cpm: 105, reach: '38M' },
  { name: 'APAC', cpm: 85, reach: '64M' },
] as const

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const numberFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
})

/* -------------------------------------------------------------------------- */
/*  Motion: one orchestrated entrance. Each card reveals when it scrolls in,  */
/*  then its own content (words, ticks, bars) plays in sequence inside it.    */
/* -------------------------------------------------------------------------- */

function useMotionVariants() {
  const reduce = useReducedMotion() ?? false

  return useMemo(() => {
    const card: Variants = {
      hidden: reduce ? { opacity: 0 } : { opacity: 0, y: 24, filter: 'blur(8px)' },
      show: (order: number = 0) => ({
        opacity: 1,
        ...(reduce ? {} : { y: 0, filter: 'blur(0px)' }),
        transition: {
          duration: reduce ? 0.2 : 0.7,
          ease: EASE,
          delay: order * 0.09,
          delayChildren: order * 0.09 + 0.3,
          staggerChildren: 0.09,
        },
      }),
    }

    const rise: Variants = {
      hidden: reduce ? { opacity: 0 } : { opacity: 0, y: 12 },
      show: {
        opacity: 1,
        ...(reduce ? {} : { y: 0 }),
        transition: { duration: 0.5, ease: EASE },
      },
    }

    const pop: Variants = {
      hidden: reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4 },
      show: {
        opacity: 1,
        ...(reduce ? {} : { scale: 1 }),
        transition: { duration: 0.4, ease: EASE },
      },
    }

    const grow: Variants = {
      hidden: reduce ? { opacity: 0 } : { opacity: 0, scaleX: 0 },
      show: {
        opacity: 1,
        ...(reduce ? {} : { scaleX: 1 }),
        transition: { duration: 0.8, ease: EASE },
      },
    }

    const draw: Variants = {
      hidden: reduce ? { opacity: 0 } : { pathLength: 0, opacity: 0 },
      show: {
        opacity: 1,
        ...(reduce ? {} : { pathLength: 1 }),
        transition: { duration: reduce ? 0.2 : 1.6, ease: 'easeInOut', delay: 0.2 },
      },
    }

    return { card, rise, pop, grow, draw }
  }, [reduce])
}

const VIEWPORT = { once: true, amount: 0.2 } as const

function cardMotion(variants: Variants, order: number) {
  return {
    variants,
    custom: order,
    initial: 'hidden' as const,
    whileInView: 'show' as const,
    viewport: VIEWPORT,
  }
}

/* -------------------------------------------------------------------------- */
/*  Abstract "markets" dot map. Decorative; the selected region lights up.    */
/* -------------------------------------------------------------------------- */

const MAP_COLS = 26
const MAP_ROWS = 9
const REGION_COLUMNS: ReadonlyArray<readonly [number, number]> = [
  [1, 8], // North America
  [10, 14], // Europe
  [16, 24], // APAC
]

const MAP_DOTS = Array.from({ length: MAP_ROWS * MAP_COLS }, (_, index) => {
  const row = Math.floor(index / MAP_COLS)
  const col = index % MAP_COLS
  const region = REGION_COLUMNS.findIndex(([start, end]) => col >= start && col <= end)
  if (region === -1) return null
  if ((row * 7 + col * 13 + row * col) % 5 === 0) return null // thins the grid into a land-like shape
  return { row, col, region }
}).filter((dot): dot is { row: number; col: number; region: number } => dot !== null)

function MarketMap({ selected }: { selected: number }) {
  return (
    <svg
      viewBox={`0 0 ${MAP_COLS * 10} ${MAP_ROWS * 10}`}
      aria-hidden="true"
      className="mt-3 h-16 w-full"
    >
      {MAP_DOTS.map(({ row, col, region }) => {
        const active = region === selected
        return (
          <circle
            key={`${row}-${col}`}
            cx={col * 10 + 5}
            cy={row * 10 + 5}
            r={active ? 2.7 : 2}
            style={active ? { animationDelay: `${(col % 6) * 140}ms` } : undefined}
            className={`transition-all duration-500 ${
              active ? 'fill-[var(--ra-green)]' : 'fill-black/12'
            }`}
          />
        )
      })}
    </svg>
  )
}

/* -------------------------------------------------------------------------- */
/*  Cards                                                                     */
/* -------------------------------------------------------------------------- */

function CampaignCard({
  selectedRegion,
  onSelect,
}: {
  selectedRegion: number
  onSelect: (index: number) => void
}) {
  const { card } = useMotionVariants()
  const region = regions[selectedRegion]

  return (
    <motion.article
      {...cardMotion(card, 0)}
      className="flex flex-col rounded-3xl border border-black/8 bg-white p-4 shadow-[0_12px_35px_rgba(0,0,0,0.08)]"
    >
      <p className="landing-eyebrow text-black/60">
        01 <span aria-hidden="true" className="mx-1 text-black/20">/</span> Global Campaigns
      </p>
      <div role="group" aria-label="Choose a campaign region" className="flex flex-wrap gap-1.5">
        {regions.map((item, index) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={selectedRegion === index}
            onClick={() => onSelect(index)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] ${
              selectedRegion === index
                ? 'border-[var(--ra-ink)] bg-[var(--ra-ink)] text-white'
                : 'border-black/8 bg-white text-[var(--ra-ink-secondary)] hover:text-[var(--ra-ink)]'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      <MarketMap selected={selectedRegion} />

      <p className="mt-2 text-sm font-semibold tabular-nums text-[var(--ra-ink)]">
        ₹{region.cpm} CPM <span className="text-[var(--ra-ink-secondary)]">·</span> {region.reach} reach
      </p>
      <p className="mt-1.5 text-xs leading-5 text-[var(--ra-ink-secondary)]">
        Set budgets and placements for audiences in your chosen markets.
      </p>
    </motion.article>
  )
}

const HEADLINE_WORDS = [
  { text: 'Manage' },
  { text: 'campaign' },
  { text: 'budgets' },
  { text: 'and' },
  { text: 'delivery' },
  { text: 'from' },
  { text: 'one', accent: true },
  { text: 'workspace.', accent: true },
]

function WorkspaceCard() {
  const { card, draw } = useMotionVariants()
  const headingReveal = useScrollReveal(1)

  return (
    <motion.article
      {...cardMotion(card, 1)}
      className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl bg-black p-5 text-white shadow-[0_16px_40px_rgba(0,0,0,0.12)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 size-52 rounded-full bg-transparent"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 320 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full"
      >
        <motion.path
          variants={draw}
          d="M0 90 C 40 80, 60 40, 100 55 S 170 20, 210 30 S 270 0, 320 10"
          fill="none"
          stroke="var(--ra-green-on-dark)"
          strokeWidth="2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <p className="relative landing-eyebrow text-white/60">
        Advertiser workspace
      </p>
      <h2 ref={headingReveal} className="relative max-w-[20ch]">
        {HEADLINE_WORDS.map((word) => (
          <span
            key={word.text}
            className={`inline-block ${word.accent ? 'text-[var(--ra-green-on-dark)]' : ''}`}
          >
            {word.text}
            {'\u00A0'}
          </span>
        ))}
      </h2>
      <Link
        href="/campaigns"
        className="group relative mt-4 inline-flex w-fit items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-mint)]"
      >
        View campaigns
        <ArrowRight
          size={14}
          aria-hidden="true"
          className="transition-transform duration-300 group-hover:translate-x-1"
        />
      </Link>
    </motion.article>
  )
}

function EstimatorCard({ cpm }: { cpm: number }) {
  const { card, grow } = useMotionVariants()
  const [budget, setBudget] = useState(100_000)
  const [role, setRole] = useState<'advertiser' | 'publisher'>('advertiser')
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.25 })

  const impressions = Math.round((budget / cpm) * 1_000)
  const clicks = Math.round(impressions * CTR)
  const countedImpressions = useCountUp(impressions, inView)
  const countedClicks = useCountUp(clicks, inView)

  return (
    <motion.article
      ref={ref}
      {...cardMotion(card, 2)}
      id="estimator"
      aria-labelledby="estimator-title"
      className="flex h-full flex-col rounded-3xl border border-black/8 bg-white p-4 shadow-[0_16px_45px_rgba(0,0,0,0.08)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
      <p className="landing-eyebrow text-black/60">
            Campaign estimator
          </p>
          <h2 id="estimator-title" className="max-w-[20ch]">
            Budget &amp; Yield Estimator
          </h2>
        </div>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-black/8 text-[var(--ra-green)]">
          <MousePointer2 size={17} aria-hidden="true" />
        </span>
      </div>

      <div
        role="group"
        aria-label="Choose estimator view"
        className="mt-3 inline-flex w-fit rounded-full border border-black/8 bg-[var(--ra-bg)] p-0.5"
      >
        {(['advertiser', 'publisher'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={role === value}
            onClick={() => setRole(value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] ${
              role === value
                ? 'bg-[var(--ra-dark)] text-white'
                : 'text-[var(--ra-ink-secondary)] hover:text-[var(--ra-ink)]'
            }`}
          >
            {value === 'advertiser' ? 'Advertiser' : 'Publisher'}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-2xl bg-[var(--ra-bg)] p-3">
        <div className="flex items-end justify-between gap-2">
          <div>
            <label htmlFor="ra-budget-range" className="text-xs font-medium text-[var(--ra-ink-secondary)]">
              Campaign budget
            </label>
            <p className="text-xl font-semibold tabular-nums tracking-tight text-[var(--ra-ink)]">
              {currencyFormatter.format(budget)}
            </p>
          </div>
          <span className="pb-1 text-xs text-[var(--ra-ink-secondary)]">INR</span>
        </div>
        <input
          id="ra-budget-range"
          type="range"
          min={MIN_BUDGET}
          max={MAX_BUDGET}
          step={BUDGET_STEP}
          value={budget}
          onChange={(event) => setBudget(Number(event.target.value))}
          className="mt-2 h-2 w-full cursor-pointer accent-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] focus-visible:ring-offset-2"
        />
        <div className="mt-0.5 flex justify-between text-[11px] tabular-nums text-[var(--ra-ink-secondary)]">
          <span>{currencyFormatter.format(MIN_BUDGET)}</span>
          <span>{currencyFormatter.format(MAX_BUDGET)}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--ra-ink)]">Estimated</h3>
        <span className="text-xs text-[var(--ra-ink-secondary)]">
          {role === 'advertiser' ? 'Campaign reach' : 'Placement potential'}
        </span>
      </div>

      {/* Decorative split bar; grows in once the card is visible. */}
      <div aria-hidden="true" className="mt-2 flex gap-1.5">
        <motion.span variants={grow} style={{ originX: 0 }} className="h-1.5 flex-[5] rounded-full bg-black" />
        <motion.span variants={grow} style={{ originX: 0 }} className="h-1.5 flex-[3] rounded-full bg-[var(--ra-green)]" />
        <motion.span variants={grow} style={{ originX: 0 }} className="h-1.5 flex-[2] rounded-full bg-black/12" />
      </div>

      <dl className="mt-2 divide-y divide-black/8 border-t border-black/8">
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="flex items-center text-sm text-[var(--ra-green)]">
            <span aria-hidden="true" className="mr-2 inline-block size-2 rounded-full bg-black" />
            Impressions
          </dt>
          <dd className="text-sm font-semibold tabular-nums text-[var(--ra-ink)]">
            {numberFormatter.format(countedImpressions)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="flex items-center text-sm text-[var(--ra-ink-secondary)]">
            <span aria-hidden="true" className="mr-2 inline-block size-2 rounded-full bg-[var(--ra-green)]" />
            Clicks
          </dt>
          <dd className="text-sm font-semibold tabular-nums text-[var(--ra-ink)]">
            {numberFormatter.format(countedClicks)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="flex items-center text-sm text-[var(--ra-ink-secondary)]">
            <span aria-hidden="true" className="mr-2 inline-block size-2 rounded-full bg-[var(--ra-green)]" />
            {PLATFORM_FEE_LABEL}
          </dt>
          <dd className="text-sm font-semibold text-[var(--ra-green)]">Included</dd>
        </div>
      </dl>
      <p className="mt-auto pt-2 text-[11px] leading-4 text-[var(--ra-ink-secondary)]">
        Illustrative estimates based on ₹{cpm} CPM and {(CTR * 100).toFixed(1)}% CTR.
      </p>
    </motion.article>
  )
}

function PublisherStudioCard() {
  const { card, rise } = useMotionVariants()

  return (
    <motion.article
      {...cardMotion(card, 3)}
      className="flex flex-1 flex-col rounded-3xl border border-black/12 bg-white p-4"
    >
      <p className="landing-eyebrow text-black/60">
        02 <span aria-hidden="true" className="mx-1 text-black/45">/</span> Publisher Script Studio
      </p>
      <motion.div
        variants={rise}
        className="rounded-xl border border-black/8 bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
      >
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="size-1.5 rounded-full bg-black/45" />
          <span className="size-1.5 rounded-full bg-black/20" />
          <span className="size-1.5 rounded-full bg-black/8" />
        </div>
        <p className="mt-2 font-mono text-[10px] leading-4 text-[var(--ra-ink)]">
          <span className="text-black/60">&lt;script</span> src=
          <span className="text-[var(--ra-ink)]">&quot;/publisher.js&quot;</span>
          <br />
          <span className="text-black/60">&gt;&lt;/script&gt;</span>
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-2.5 w-px translate-y-0.5 animate-pulse bg-black"
          />
        </p>
      </motion.div>
      <p className="mt-3 text-xs leading-5 text-[var(--ra-ink-secondary)]">
        Create and manage publisher tags for your inventory.
      </p>
      <Link
        href="/publisher/placements"
        className="group mt-auto inline-flex w-fit items-center gap-2 pt-2 text-sm font-semibold text-[var(--ra-ink)] hover:text-[var(--ra-ink-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)]"
      >
        Open script studio
        <ArrowRight
          size={14}
          aria-hidden="true"
          className="transition-transform duration-300 group-hover:translate-x-1"
        />
      </Link>
    </motion.article>
  )
}

const PREFLIGHT_CHECKS = ['Format', 'Policy', 'Landing page'] as const

function PreFlightCard() {
  const { card, rise, pop } = useMotionVariants()

  return (
    <motion.article
      {...cardMotion(card, 4)}
      className="flex flex-1 flex-col rounded-3xl border border-black/12 bg-white p-4"
    >
      <p className="landing-eyebrow text-black/60">
        03 <span aria-hidden="true" className="mx-1 text-black/45">/</span> Pre-Flight Ad Tester
      </p>
      <div className="rounded-xl border border-black/8 bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-[var(--ra-green)] text-white">
            <ShieldCheck size={17} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[var(--ra-ink)]">Creative checks</p>
            <p className="text-[11px] text-[var(--ra-ink-secondary)]">Ready for review</p>
          </div>
        </div>
        <ul className="mt-2.5 space-y-1.5">
          {PREFLIGHT_CHECKS.map((label) => (
            <motion.li
              key={label}
              variants={rise}
              className="flex items-center gap-2 text-xs font-medium text-[var(--ra-ink)]"
            >
              <motion.span
                variants={pop}
                className="grid size-4 place-items-center rounded-full bg-[var(--ra-green)] text-white"
              >
                <Check size={10} strokeWidth={3} aria-hidden="true" />
              </motion.span>
              {label}
            </motion.li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-xs leading-5 text-[var(--ra-ink-secondary)]">
        Preview a creative and catch issues before launch.
      </p>
      <Link
        href="/ad-tester"
        className="group mt-auto inline-flex w-fit items-center gap-2 pt-2 text-sm font-semibold text-[var(--ra-ink)] hover:text-[var(--ra-ink-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
      >
        Test an ad
        <ArrowRight
          size={14}
          aria-hidden="true"
          className="transition-transform duration-300 group-hover:translate-x-1"
        />
      </Link>
    </motion.article>
  )
}

export function FeatureBento() {
  // Lifted here so the region pills also drive the estimator's CPM.
  const [selectedRegion, setSelectedRegion] = useState(0)

  return (
    <section
      id="consoles"
      aria-label="RivinityADS platform tools"
      className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pb-16 pt-[104px] sm:px-6 lg:px-8"
    >
      <div className="grid items-stretch gap-3 lg:grid-cols-[0.92fr_1.16fr_0.92fr]">
        <div className="flex flex-col gap-3">
          <CampaignCard selectedRegion={selectedRegion} onSelect={setSelectedRegion} />
          <WorkspaceCard />
        </div>
        <EstimatorCard cpm={regions[selectedRegion].cpm} />
        <div className="flex flex-col gap-3">
          <PublisherStudioCard />
          <PreFlightCard />
        </div>
      </div>
    </section>
  )
}
