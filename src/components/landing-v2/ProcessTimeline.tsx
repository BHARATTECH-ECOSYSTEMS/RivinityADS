'use client'

import type { CSSProperties } from 'react'
import Link from 'next/link'
import { motion } from 'motion/react'
import { PinnedStage } from './PinnedStage'

const STEP_HEIGHTS = [40, 55, 70, 85] as const

const steps = [
  {
    number: '01',
    title: 'Fund and Target',
    description: 'Fund your wallet, target a city or region, and select placements.',
  },
  {
    number: '02',
    title: 'Pre-flight Ad Tester',
    description: 'Preview creative formats and check the destination before submission.',
  },
  {
    number: '03',
    title: 'Admin Approval',
    description: 'Campaign details and creative are reviewed before delivery.',
  },
  {
    number: '04',
    title: 'Live Delivery',
    description: 'Track impressions and delivery across publisher inventory worldwide.',
  },
] as const

export function ProcessTimeline() {
  return (
    <section id="how-it-works" aria-labelledby="process-timeline-title" className="w-full bg-white">
      <PinnedStage steps={steps.length}>
        {({ progress, activeIndex }) => (
          <div className="flex h-full min-h-0 flex-col py-2">
            <h2 id="process-timeline-title" className="mb-4 max-w-[20ch] text-[var(--ra-ink)] lg:mb-10">
              From ad submission to live delivery in 4 steps.
            </h2>

            <div className="relative min-h-0 flex-1 lg:relative">
              <ol className="flex h-full flex-col border-b border-black/20 lg:relative lg:block lg:border-0">
                {steps.map((step, index) => {
                  const reached = index <= activeIndex
                  const inactiveStroke = '1.2px rgba(0, 0, 0, 0.22)'

                  return (
                    <li
                      key={step.number}
                      style={{
                        '--step-left': `${index * 25}%`,
                        '--step-height': `${STEP_HEIGHTS[index]}%`,
                      } as CSSProperties}
                      className={`relative flex min-h-0 flex-1 gap-3 border-l border-t-2 px-3 py-2 transition-colors duration-500 motion-reduce:transition-none lg:absolute lg:bottom-0 lg:left-[var(--step-left)] lg:h-[var(--step-height)] lg:w-1/4 lg:flex-col lg:items-start lg:gap-2 lg:px-3 lg:py-2 ${
                        reached
                          ? 'border-t-[var(--ra-green)] border-l-black bg-black/[0.04]'
                          : 'border-t-black/20 border-l-black/20 bg-transparent'
                      }`}
                    >
                      {index === activeIndex && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-2 top-4 size-3.5 rounded-full bg-[var(--ra-green)] transition-transform duration-500 motion-reduce:transition-none lg:hidden"
                        />
                      )}
                      <span
                        className={`shrink-0 text-4xl font-medium leading-none transition-colors duration-500 motion-reduce:transition-none lg:text-4xl xl:text-5xl ${
                          reached ? 'text-black' : 'text-transparent'
                        }`}
                        style={{ WebkitTextStroke: reached ? '1.2px #000000' : inactiveStroke }}
                      >
                        {step.number}
                      </span>
                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-medium transition-colors duration-500 motion-reduce:transition-none sm:text-base ${
                            reached ? 'text-black' : 'text-black/45'
                          }`}
                        >
                          {step.title}
                        </h3>
                        <p
                          className={`mt-1 text-[13px] leading-5 transition-colors duration-500 motion-reduce:transition-none ${
                            reached ? 'text-black' : 'text-black/45'
                          }`}
                        >
                          {step.description}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>

              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-10 hidden size-3.5 rounded-full bg-[var(--ra-green)] transition-[left,top] duration-[800ms] ease-[cubic-bezier(0.6,0,0.3,1)] lg:block"
                style={{
                  left: `${activeIndex * 25}%`,
                  top: `${100 - STEP_HEIGHTS[activeIndex]}%`,
                }}
              />
            </div>

            <div className="mt-3 flex shrink-0 items-center justify-between gap-4">
              <Link
                href="/campaigns/new"
                className="inline-flex min-h-12 items-center rounded-full bg-black px-6 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
              >
                Start your first campaign →
              </Link>
              <span className="shrink-0 text-xs font-semibold tabular-nums tracking-[0.16em] text-[var(--ra-ink)]">
                {String(activeIndex + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
              </span>
            </div>
            <div className="mt-2 h-px shrink-0 overflow-hidden bg-black/15">
              <motion.div className="h-full origin-left bg-[var(--ra-green)]" style={{ scaleX: progress }} />
            </div>
          </div>
        )}
      </PinnedStage>
    </section>
  )
}
