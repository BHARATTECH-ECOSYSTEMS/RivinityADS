'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { PLATFORM_FEE_LABEL } from '@/data/landing'

const questions = [
  {
    question: 'How does the ₹0.00 platform fee work?',
    answer: `${PLATFORM_FEE_LABEL} is the platform charge shown for campaigns. Card, wallet, or payment-provider charges may apply separately.`,
  },
  {
    question: 'Can I target audiences outside India?',
    answer:
      'Yes. Choose available countries, regions, or cities when setting up a campaign. Inventory and targeting options depend on the selected market.',
  },
  {
    question: 'How long does creative approval take?',
    answer:
      'Creative reviews are targeted for approval in under 15 minutes. Actual review times may vary.', // TODO: verify approval-time target.
  },
  {
    question: 'How do publishers add the ad tag?',
    answer:
      'Copy the async <script> tag, add your placement ID, and place it in the page markup where the ad should appear. Test the placement before serving live traffic.',
  },
] as const

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="flex min-h-svh items-center bg-white pt-[104px] pb-16 lg:h-svh lg:min-h-0"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.9fr] lg:px-8">
        <h2
          id="faq-title"
          className="text-[var(--ra-ink)]"
        >
          FAQ
        </h2>

        <div className="divide-y divide-black/20 border-y border-black/20">
          {questions.map((item, index) => {
            const expanded = openIndex === index
            const buttonId = `landing-faq-trigger-${index}`
            const panelId = `landing-faq-panel-${index}`

            return (
              <div key={item.question}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(expanded ? null : index)}
                    className={`flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-base font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-black ${
                      expanded ? 'text-[var(--ra-ink)]' : 'text-black/60'
                    }`}
                  >
                    {item.question}
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-full border ${
                        expanded
                          ? 'border-black bg-black text-white'
                          : 'border-black/30 bg-white text-black'
                      }`}
                    >
                      {expanded ? (
                        <Minus size={14} aria-hidden="true" />
                      ) : (
                        <Plus size={14} aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  aria-hidden={!expanded}
                  inert={!expanded}
                  className="grid transition-[grid-template-rows] duration-[350ms] ease-in-out motion-reduce:transition-none"
                  style={{ gridTemplateRows: expanded ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-3xl pb-5 pr-10 text-sm leading-6 text-[var(--ra-ink-secondary)]">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
