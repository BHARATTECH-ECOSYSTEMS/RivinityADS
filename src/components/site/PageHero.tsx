'use client'

import type { ReactNode } from 'react'
import { useTyper, LimeButton, TextLink } from '@/components/reel/kit'
import { Mark, Marked } from '@/components/reel/Mark'

/** The reel hero, for inner pages: a lead line and a typed swap word with the lime highlight. */
export function PageHero({
  lead,
  words,
  body,
  primary,
  secondary,
  children,
  align = 'center',
}: {
  lead: string
  words: string[]
  body: string
  primary: { label: string; href: string }
  secondary?: { label: string; href: string }
  children?: ReactNode
  align?: 'center' | 'split'
}) {
  const { text, typing } = useTyper(words, { hold: 2200 })
  return (
    <section className={`rl-phero rl-phero--${align}`}>
      <div className="rl-phero__copy">
        <h1 className="rl-hero__title rl-phero__title">
          <span className="rl-hero__line">{lead}</span>
          <span className="rl-hero__line">
            <span className="rl-hero__word">
              <span className="rl-hero__hl" aria-hidden="true" />
              <span className="rl-hero__wtext">{text}</span>
              <span className={`rl-caret${typing ? ' is-typing' : ''}`} aria-hidden="true" />
            </span>
          </span>
          <span className="sr-only">{words.join(' ')}</span>
        </h1>
        <p className="rl-phero__body">{body}</p>
        <div className="rl-phero__cta">
          <Mark kind="arrow" className="rl-cta-arrow" />
          <LimeButton href={primary.href} label={primary.label} />
          {secondary && <TextLink href={secondary.href} label={secondary.label} />}
        </div>
      </div>
      {children && <div className="rl-phero__visual">{children}</div>}
    </section>
  )
}
