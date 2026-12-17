'use client'

import type { CSSProperties } from 'react'
import Link from 'next/link'
import {
  AppWindow,
  Bell,
  Building2,
  CreditCard,
  Globe,
  Image as ImageIcon,
  Landmark,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Newspaper,
  Share2,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useScrollReveal } from '@/components/landing-v2/useScrollReveal'

type Item = { name: string; icon?: LucideIcon; text?: string }

const groups: { value: string; label: string; duration: number; items: Item[] }[] = [
  {
    value: '5',
    label: 'Ad formats',
    duration: 34,
    items: [
      { name: 'Banner', icon: ImageIcon },
      { name: 'Native', icon: Newspaper },
      { name: 'Popunder', icon: AppWindow },
      { name: 'Push', icon: Bell },
      { name: 'Social Bar', icon: Share2 },
    ],
  },
  {
    value: '5',
    label: 'Ways to target a place',
    duration: 40,
    items: [
      { name: 'Country', icon: Globe },
      { name: 'Region', icon: MapIcon },
      { name: 'City', icon: Building2 },
      { name: 'PIN code', icon: MapPin },
      { name: 'Radius', icon: LocateFixed },
    ],
  },
  {
    value: '3',
    label: 'Ways to fund',
    duration: 28,
    items: [
      { name: 'UPI', text: 'UPI' },
      { name: 'Card', icon: CreditCard },
      { name: 'Wallet', icon: Wallet },
    ],
  },
  {
    value: '2',
    label: 'Ways to get paid',
    duration: 22,
    items: [
      { name: 'UPI', text: 'UPI' },
      { name: 'Bank transfer', icon: Landmark },
    ],
  },
]

const orbitCss = `
@keyframes ms-rot { to { transform: rotate(360deg); } }
.ms-spin { animation: ms-rot var(--d) linear infinite; }
.ms-counter { animation: ms-rot var(--d) linear infinite reverse; }
.ms-orbit:hover .ms-spin, .ms-orbit:hover .ms-counter { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) {
  .ms-spin, .ms-counter { animation: none; }
}
`

export function MetricsStrip() {
  return (
    <section
      aria-label="RivinityADS platform capabilities"
      className="mx-auto w-full max-w-7xl px-4 pb-16 pt-[104px] sm:px-6 lg:px-8"
    >
      <style>{orbitCss}</style>

      <div className="grid items-stretch gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="flex flex-col justify-center">
          <span aria-hidden="true" className="mb-4 block h-0.5 w-10 bg-[var(--ra-green)]" />
          <h2 className="max-w-md text-3xl font-medium leading-[1.1] tracking-tight text-[var(--ra-ink)] lg:text-4xl xl:text-5xl">
            <span className="block">Plan campaigns across global markets.</span>
            <span className="block">Target cities and regions.</span>
            <span className="block">Track delivery alongside publisher earnings.</span>
          </h2>
          <Link
            href="/campaigns/new"
            className="mt-7 inline-flex min-h-12 self-start items-center rounded-full bg-black px-6 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
          >
            Start your first campaign →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2">
          {groups.map((group, index) => (
            <Orbit key={group.label} group={group} index={index} />
          ))}
        </div>
      </div>
    </section>
  )
}

function Orbit({
  group,
  index,
}: {
  group: (typeof groups)[number]
  index: number
}) {
  const reveal = useScrollReveal(index)
  const count = group.items.length

  return (
    <article ref={reveal} className="ms-orbit group flex flex-col items-center text-center">
      <div aria-hidden="true" className="relative h-[180px] w-[180px]">
        <div className="absolute left-6 top-6 h-[132px] w-[132px] rounded-full border border-dashed border-black/20" />

        <p className="absolute inset-0 flex items-center justify-center text-4xl font-semibold tabular-nums text-[var(--ra-ink)] transition-colors group-hover:text-[var(--ra-green)]">
          {group.value}
        </p>

        <div className="ms-spin absolute inset-0" style={{ '--d': `${group.duration}s` } as CSSProperties}>
          {group.items.map((item, i) => {
            const angle = -90 + (360 / count) * i
            const Icon = item.icon
            return (
              <div
                key={item.name}
                className="absolute left-1/2 top-1/2 -ml-4 -mt-4 h-8 w-8"
                style={{ transform: `rotate(${angle}deg) translateX(66px) rotate(${-angle}deg)` }}
              >
                <div
                  title={item.name}
                  className="ms-counter flex h-8 w-8 items-center justify-center rounded-full border border-black/12 bg-white text-[var(--ra-ink)]"
                  style={{ '--d': `${group.duration}s` } as CSSProperties}
                >
                  {Icon ? (
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <span className="text-[9px] font-bold tracking-wide">{item.text}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <h3 className="mt-4 text-base font-medium text-[var(--ra-ink)]">{group.label}</h3>
      <p className="mt-1 max-w-[16rem] text-sm leading-6 text-[var(--ra-ink-secondary)]">
        {group.items.map((item) => item.name).join(', ')}
      </p>
    </article>
  )
}
