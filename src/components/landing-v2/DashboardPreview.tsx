'use client'

import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  BarChart3,
  CreditCard,
  Globe,
  LayoutDashboard,
  Layers,
  Search,
} from 'lucide-react'
import { useCountUp, useScrollReveal } from '@/components/landing-v2/useScrollReveal'

type Metric = 'Earnings' | 'Impressions' | 'Clicks'

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const currencyFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const metrics: Metric[] = ['Earnings', 'Impressions', 'Clicks']
const chartPaths: Record<Metric, { current: string; previous: string }> = {
  Earnings: {
    current: 'M24 150 C58 142 68 126 104 132 S153 112 184 116 S230 88 264 98 S307 72 344 82 S393 55 424 66 S469 34 504 48 S550 27 576 24',
    previous: 'M24 158 C60 148 78 145 104 146 S152 130 184 138 S232 120 264 126 S309 104 344 112 S391 88 424 102 S472 76 504 91 S550 69 576 76',
  },
  Impressions: {
    current: 'M24 156 C60 142 72 148 104 126 S153 133 184 107 S230 116 264 88 S308 100 344 72 S394 81 424 58 S466 68 504 39 S545 45 576 24',
    previous: 'M24 160 C58 151 78 155 104 145 S153 138 184 132 S228 139 264 116 S309 128 344 104 S391 111 424 90 S470 100 504 77 S548 87 576 68',
  },
  Clicks: {
    current: 'M24 155 C59 150 73 132 104 139 S151 104 184 115 S229 92 264 103 S305 63 344 77 S393 51 424 68 S468 37 504 52 S547 28 576 24',
    previous: 'M24 164 C60 154 77 158 104 148 S151 143 184 139 S230 118 264 128 S306 103 344 117 S393 91 424 104 S469 80 504 96 S549 70 576 80',
  },
}

function CountValue({
  target,
  active,
  reducedMotion,
  format,
}: {
  target: number
  active: boolean
  reducedMotion: boolean
  format: (value: number) => string
}) {
  const value = useCountUp(target, active && !reducedMotion)
  return <>{format(reducedMotion ? target : value)}</>
}

function TrendBadge({ value }: { value: string }) {
  const down = value.startsWith('-')
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-medium tabular-nums ${
        down
          ? 'bg-black/8 text-black/65'
          : 'bg-[var(--ra-green)]/10 text-[var(--ra-green)]'
      }`}
    >
      {value}
    </span>
  )
}

function TrendChart({
  metric,
  replay,
  active,
  reducedMotion,
}: {
  metric: Metric
  replay: number
  active: boolean
  reducedMotion: boolean
}) {
  const paths = chartPaths[metric]
  const area = `${paths.current} L576 184 L24 184 Z`
  const ready = active || reducedMotion

  return (
    <svg
      key={`${metric}-${replay}`}
      viewBox="0 0 600 190"
      preserveAspectRatio="none"
      className="h-full min-h-0 w-full"
      role="img"
      aria-label={`${metric} for the current and previous periods`}
    >
      <path d={area} fill="rgba(0,0,0,0.04)" />
      <motion.path
        d={paths.previous}
        fill="none"
        stroke="rgba(0,0,0,0.3)"
        strokeWidth="2"
        strokeDasharray="5 6"
        strokeLinecap="round"
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: ready ? 1 : 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.9, delay: reducedMotion ? 0 : 0.08 }}
      />
      <motion.path
        d={paths.current}
        fill="none"
        stroke="var(--ra-ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: ready ? 1 : 0 }}
        transition={{ duration: reducedMotion ? 0 : 1, delay: reducedMotion ? 0 : 0.12 }}
      />
    </svg>
  )
}

const navGroups = [
  {
    title: 'INVENTORY',
    items: [
      { label: 'Websites', Icon: Globe },
      { label: 'Ad Placements', Icon: Layers },
    ],
  },
  {
    title: 'INSIGHTS',
    items: [{ label: 'Statistics', Icon: BarChart3 }, { label: 'Earnings', Icon: BarChart3 }],
  },
  {
    title: 'MONEY',
    items: [{ label: 'Payments', Icon: CreditCard }],
  },
]

export function DashboardPreview() {
  const [visible, setVisible] = useState(false)
  const [chartActive, setChartActive] = useState(false)
  const [metric, setMetric] = useState<Metric>('Earnings')
  const [replay, setReplay] = useState(0)
  const reducedMotion = useReducedMotionPreference()
  const sectionRef = useScrollReveal(0, setVisible)

  useEffect(() => {
    if (!visible || reducedMotion) return
    const timer = window.setTimeout(() => setChartActive(true), 900)
    return () => window.clearTimeout(timer)
  }, [reducedMotion, visible])

  const stats = [
    { label: 'Earnings', value: 7860, format: (value: number) => `₹${currencyFormat.format(value)}`, trend: '+12.6%' },
    { label: 'Impressions', value: 99200, format: (value: number) => numberFormat.format(value), trend: '+15.9%' },
    { label: 'Clicks', value: 2380, format: (value: number) => numberFormat.format(value), trend: '+9.4%' },
    { label: 'eCPM', value: 7923, format: (value: number) => `₹${(value / 100).toFixed(2)}`, trend: '-1.3%' },
  ]

  function selectMetric(next: Metric) {
    setMetric(next)
    setReplay((value) => value + 1)
  }

  return (
    <section
      ref={sectionRef}
      id="dashboard-preview"
      className="flex min-h-svh items-center bg-white pt-[104px] pb-16 text-[var(--ra-ink)] lg:h-svh lg:min-h-0 lg:overflow-hidden"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="mb-10 flex items-end justify-between gap-3">
          <h2>Your campaigns, at a glance</h2>
          <p className="shrink-0 text-xs text-black/50">Sample data</p>
        </header>

        <div className="overflow-hidden rounded-2xl border border-black/10 bg-white lg:flex lg:h-[min(60svh,calc(100svh_-_252px),540px)]">
          <motion.aside
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: visible ? 1 : 0, y: visible || reducedMotion ? 0 : 12 }}
            transition={{ duration: reducedMotion ? 0 : 0.45 }}
            className="hidden w-[170px] shrink-0 flex-col border-r border-black/10 p-3 lg:flex"
          >
            <div className="flex items-center gap-2 px-1 py-1.5">
              <span className="grid size-8 place-items-center rounded-full bg-black text-sm font-semibold text-white">R</span>
              <span className="text-xs font-semibold">RivinityADS</span>
            </div>
            <nav aria-label="Dashboard preview" className="mt-5 space-y-4">
              <div className="rounded-full bg-black px-3 py-2 text-white">
                <span className="flex items-center gap-2 text-xs font-medium">
                  <LayoutDashboard size={14} aria-hidden="true" /> Dashboard
                </span>
              </div>
              {navGroups.map((group) => (
                <div key={group.title}>
                  <p className="px-2 text-[9px] font-semibold tracking-[0.12em] text-black/40">{group.title}</p>
                  <ul className="mt-1 space-y-0.5">
                    {group.items.map(({ label, Icon }) => (
                      <li key={label} className="flex items-center gap-2 rounded-full px-2 py-1.5 text-[11px] text-black/65">
                        <Icon size={13} aria-hidden="true" /> {label}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </motion.aside>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: visible ? 1 : 0, y: visible || reducedMotion ? 0 : 12 }}
            transition={{ duration: reducedMotion ? 0 : 0.45, delay: reducedMotion ? 0 : 0.06 }}
            className="flex min-w-0 flex-1 flex-col p-3 sm:p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Publisher Console</h3>
              <label className="flex h-8 w-40 items-center gap-2 rounded-full border border-black/10 px-3 text-black/40 sm:w-52">
                <Search size={13} aria-hidden="true" />
                <input aria-label="Search pages" placeholder="Search pages" className="min-w-0 flex-1 bg-transparent text-xs text-black placeholder:text-black/40 focus:outline-none" />
              </label>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {stats.map((stat, index) => (
                <motion.article
                  key={stat.label}
                  initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: visible ? 1 : 0, y: visible || reducedMotion ? 0 : 12 }}
                  transition={{ duration: reducedMotion ? 0 : 0.4, delay: reducedMotion ? 0 : 0.14 + index * 0.07 }}
                  className="min-w-0 rounded-xl border border-black/10 bg-white p-2.5 sm:p-3"
                >
                  <p className="text-[10px] text-black/55 sm:text-xs">{stat.label}</p>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
                    <p className="font-sans text-base font-semibold tabular-nums sm:text-lg">
                      <CountValue
                        key={stat.label}
                        target={stat.value}
                        active={visible}
                        reducedMotion={reducedMotion}
                        format={stat.format}
                      />
                    </p>
                    <TrendBadge value={stat.trend} />
                  </div>
                </motion.article>
              ))}
            </div>

            <div className="mt-3 grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(250px,1fr)]">
              <motion.section
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: visible ? 1 : 0, y: visible || reducedMotion ? 0 : 14 }}
                transition={{ duration: reducedMotion ? 0 : 0.45, delay: reducedMotion ? 0 : 0.48 }}
                aria-label="Publisher performance"
                className="flex min-h-[240px] min-w-0 flex-col rounded-xl border border-black/10 p-3 sm:p-4 lg:min-h-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div role="group" aria-label="Performance metric" className="flex items-center gap-1">
                    {metrics.map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={metric === item}
                        onClick={() => selectMetric(item)}
                        className={`rounded-full px-3 py-1.5 text-[10px] font-medium sm:text-xs ${metric === item ? 'bg-black text-white' : 'text-black/60 hover:bg-black/5'}`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 text-[9px] text-black/55 sm:text-[10px]">
                    <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-black" aria-hidden="true" />This period</span>
                    <span className="flex items-center gap-1.5"><span className="w-4 border-t border-dashed border-black/35" aria-hidden="true" />Previous</span>
                  </div>
                </div>
                <p className="mt-3 text-base font-semibold tabular-nums sm:text-lg">
                  <CountValue
                    key={`chart-value-${replay}`}
                    target={7868}
                    active={chartActive}
                    reducedMotion={reducedMotion}
                    format={(value) => `₹${currencyFormat.format(value)}`}
                  />{' '}
                  <span className="text-xs font-normal text-black/55 sm:text-sm">in the last 30 days</span>
                </p>
                <div className="mt-2 min-h-0 flex-1">
                  <TrendChart metric={metric} replay={replay} active={chartActive} reducedMotion={reducedMotion} />
                </div>
              </motion.section>

              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: visible ? 1 : 0, y: visible || reducedMotion ? 0 : 14 }}
                transition={{ duration: reducedMotion ? 0 : 0.45, delay: reducedMotion ? 0 : 0.55 }}
                className="grid gap-3 sm:grid-cols-2 lg:flex lg:flex-col"
              >
                <section aria-label="Next payout" className="rounded-xl border border-black/10 p-3 sm:p-4">
                  <h3 className="text-xs font-semibold sm:text-sm">Next payout</h3>
                  <p className="mt-2 text-lg font-semibold tabular-nums sm:text-xl">₹7,860 / ₹10,000</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/8">
                    <motion.div
                      initial={{ width: reducedMotion ? '79%' : '0%' }}
                      animate={{ width: chartActive || reducedMotion ? '79%' : '0%' }}
                      transition={{ duration: reducedMotion ? 0 : 0.8, delay: reducedMotion ? 0 : 0.8 }}
                      className="h-full rounded-full bg-[var(--ra-green)]"
                    />
                  </div>
                  <p className="mt-2 text-[10px] text-black/55 sm:text-xs">79% of the minimum payout.</p>
                </section>

                <section aria-label="Tasks to complete" className="rounded-xl border border-black/10 p-3 sm:p-4 lg:flex-1">
                  <h3 className="text-xs font-semibold sm:text-sm">Tasks to complete</h3>
                  <ul className="mt-1 divide-y divide-black/10">
                    {[
                      { label: 'Site is in review', action: 'View' },
                      { label: 'Add a payout method', action: 'Add' },
                    ].map((task) => (
                      <li key={task.label} className="flex items-center justify-between gap-2 py-2.5">
                        <span className="min-w-0 text-[11px] text-black/70 sm:text-xs">{task.label}</span>
                        <button type="button" className="shrink-0 rounded-full border border-black/10 px-3 py-1 text-[10px] font-medium sm:text-xs">
                          {task.action}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

function useReducedMotionPreference() {
  // useScrollReveal handles the reduced-motion reveal path; this hook keeps
  // every child transition at its final state when the preference is enabled.
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return reducedMotion
}
