'use client'

import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export function useOrbit(root: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const page = root.current
    if (!page) return
    gsap.registerPlugin(ScrollTrigger)
    const media = gsap.matchMedia(page)
    media.add({
      all: 'all',
      compact: '(max-width: 760px)',
      still: '(prefers-reduced-motion: reduce)',
    }, ({ conditions }) => {
      const { compact, still } = conditions!
      let restore: (() => void) | undefined
      const gallery = page.querySelector<HTMLElement>('.o-gallery')
      const stage = gallery?.querySelector<HTMLElement>('.o-stage')
      const slides = Array.from(stage?.querySelectorAll<HTMLElement>('.o-slide') ?? [])
      const initial = gallery?.getAttribute('data-active')

      // Travel is measured against the sticky frame so mobile browser chrome
      // and a shorter stage never shift the hand-off into the next section.
      if (gallery && stage && slides.length > 1) {
        const last = slides.length - 1
        const previous = slides.map(slide => slide.inert)
        let current = -1
        const activate = (p: number) => {
          const next = Math.round(p * last)
          if (next === current) return
          current = next
          gallery.dataset.active = String(next)
          slides.forEach((slide, i) => {
            slide.inert = i !== next
            if (still) slide.style.visibility = i === next ? 'visible' : 'hidden'
          })
        }
        gsap.set(slides, {
          zIndex: i => i + 1,
          visibility: 'visible',
          yPercent: i => i && !still ? 101 : 0,
          transformOrigin: '50% 85%',
        })
        activate(0)
        const trigger = {
          trigger: gallery,
          start: 'top top',
          end: () => '+=' + Math.max(1, gallery.offsetHeight - stage.offsetHeight),
          onUpdate: (self: ScrollTrigger) => activate(self.progress),
          onRefresh: (self: ScrollTrigger) => activate(self.progress),
        }
        if (still) ScrollTrigger.create(trigger)
        else {
          // Each print dwells for 24% of its interval on either side of a
          // half-interval lift. The foreground takes focus at the crossover.
          const stack = gsap.timeline({ scrollTrigger: { ...trigger, scrub: true } })
          stack.to({}, { duration: last })
          slides.slice(1).forEach((slide, i) => {
            const timing = { duration: .52, ease: 'power2.inOut' }
            stack.to(slides[i], { ...timing, scale: .91, yPercent: -6, rotation: compact ? 0 : i ? 2 : -2 }, i + .24)
            stack.to(slide, { ...timing, yPercent: 0 }, i + .24)
          })
        }
        restore = () => {
          slides.forEach((slide, i) => { slide.inert = previous[i] })
          if (initial == null) gallery.removeAttribute('data-active')
          else gallery.setAttribute('data-active', initial)
        }
      }
      if (still) return restore

      const hero = page.querySelector('.o-hero')
      if (hero) {
        const exit = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
        exit.to('.o-sky', { yPercent: compact ? 6 : 14, scale: 1.06, ease: 'none' }, 0)
          .to('.o-copy', { yPercent: -24, opacity: 0, ease: 'power1.in' }, 0)
      }

      const cards = Array.from(page.querySelectorAll<HTMLElement>('.o-deck .o-card'))
      if (cards.length) {
        const mid = (cards.length - 1) / 2
        if (compact) {
          cards.forEach((card, i) => gsap.from(card, {
            xPercent: i % 2 ? 8 : -8, rotation: i % 2 ? 4 : -4, y: 38,
            scrollTrigger: { trigger: card, start: 'top 98%', end: 'top 58%', scrub: .28 },
          }))
        } else {
          gsap.from(cards, {
            x: (i, card) => (mid - i) * card.offsetWidth * .9,
            y: i => 50 + Math.abs(mid - i) * 25,
            rotation: i => (i - mid) * 13,
            transformOrigin: '50% 95%',
            ease: 'power1.inOut',
            scrollTrigger: { trigger: cards[0].parentElement, start: 'top 96%', end: 'top 43%', scrub: .32, invalidateOnRefresh: true },
          })
        }
      }
      page.querySelectorAll<HTMLElement>('.o-chapter').forEach(section=>{
        const scrollTrigger={trigger:section,start:'top 88%',end:'center 66%',scrub:.35}
        gsap.from(section.children[0],{y:55,opacity:.15,scrollTrigger})
        gsap.from(section.children[1],{clipPath:'inset(0 0 98% 0)',scrollTrigger})
      })
      gsap.from('.o-bars i',{scaleY:0,transformOrigin:'bottom',stagger:.08,scrollTrigger:{trigger:'.o-results',start:'top 75%',end:'center 55%',scrub:.3}})
      gsap.from('.o-delivery h2',{letterSpacing:'-.01em',opacity:.2,scrollTrigger:{trigger:'.o-delivery',start:'top 85%',end:'top 35%',scrub:.3}})
      const path = page.querySelector('.o-path')
      if (path) {
        const line = path.querySelector<SVGPathElement>('svg path')
        const steps = path.querySelectorAll('.o-step')
        const trace = gsap.timeline({ scrollTrigger: { trigger: path, start: 'top 84%', end: 'bottom 72%', scrub: .32 } })
        if (line) {
          const length = line.pathLength.baseVal || line.getTotalLength()
          trace.fromTo(line, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 1, ease: 'none' }, 0)
        }
        if (steps.length) trace.from(steps, { y: 44, opacity: .12, duration: .34, stagger: .33, ease: 'power2.out' }, 0)
      }
      const word = page.querySelector('.o-close .o-word')
      if (word) gsap.from(word, {
        scale: .82, yPercent: 24, transformOrigin: '50% 100%',
        scrollTrigger: { trigger: word.parentElement, start: 'top 92%', end: 'center 68%', scrub: .4 },
      })
      return restore
    })
    return () => media.revert()
  }, [root])
}



