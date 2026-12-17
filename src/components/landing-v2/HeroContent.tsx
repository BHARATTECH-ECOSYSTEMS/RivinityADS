'use client'

import Link from 'next/link'
import { ArrowRight, Play } from 'lucide-react'
import { HeroComposer } from '@/components/landing-v2/HeroComposer'

export function HeroContent() {
  return (
    <section
      id="overview"
      aria-labelledby="hero-title"
      className="mx-auto flex min-h-svh w-full max-w-7xl flex-col items-center justify-start gap-12 px-4 pb-16 pt-[104px] sm:px-6 lg:flex-row lg:justify-between lg:gap-16 lg:px-8"
    >
      <div className="max-w-2xl">
        <h1
          id="hero-title"
          className="mt-0 max-w-2xl text-[clamp(3rem,4.8vw,4rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-[var(--ra-ink)]"
        >
          Reach the right people.
          <span className="block text-[var(--ra-ink-secondary)]">
            Anywhere.
          </span>
        </h1>
        <p className="landing-subcopy text-black/60">
          Target audiences by city or region worldwide. Fund instantly by card, UPI, or wallet, and pay publishers directly.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            href="/campaigns/new"
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-black px-6 text-sm font-bold text-white transition-transform hover:-translate-y-0.5 hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)] focus-visible:ring-offset-2"
          >
            Explore platform <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <Link
            href="/#how-it-works"
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-black bg-white px-4 text-sm font-semibold text-[var(--ra-ink)] transition-colors hover:bg-black/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet)]"
          >
            <span className="grid size-8 place-items-center rounded-full border border-black/8 bg-white">
              <Play size={13} fill="currentColor" aria-hidden="true" />
            </span>
            See how it works
          </Link>
        </div>
      </div>

      <HeroComposer />
    </section>
  )
}
