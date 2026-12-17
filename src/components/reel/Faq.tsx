'use client'

import { MoodDoodle } from './MoodDoodle'

import { useState } from 'react'
import { reelFaq } from '@/data/reel'
import { useReveal } from './kit'
import { Marked } from './Mark'

export function Faq() {
  const [open, setOpen] = useState<number | null>(null)
  const list = useReveal<HTMLDivElement>({ selector: '.rl-faq__item', y: 40, stagger: 0.07 })
  return (
    <section className="rl-faq" id="faq">
      <div className="rl-faq__side">
        <h2 className="rl-h2">
          {reelFaq.title[0]} <MoodDoodle mood="surprised" className="rl-spark" />
          <br />
          <Marked kind="circle">{reelFaq.title[1]}</Marked>
        </h2>
        <p>{reelFaq.body}</p>
      </div>
      <div className="rl-faq__list" ref={list}>
        {reelFaq.items.map((f, i) => {
          const isOpen = open === i
          return (
            <div key={f.q} className={`rl-faq__item${isOpen ? ' is-open' : ''}`} style={{ ['--i' as string]: i }}>
              <span className="rl-faq__tab" aria-hidden="true" />
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`rl-faq-${i}`}
                  id={`rl-faq-b-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                >
                  <span className="rl-faq__n">{String(i + 1).padStart(2, '0')}</span>
                  <span className="rl-faq__q">{f.q}</span>
                  <span className="rl-faq__plus" aria-hidden="true" />
                </button>
              </h3>
              <div className="rl-faq__a" id={`rl-faq-${i}`} role="region" aria-labelledby={`rl-faq-b-${i}`}>
                <div>
                  <p>{f.a}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
