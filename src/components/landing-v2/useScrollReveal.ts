'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefCallback } from 'react'

export function useScrollReveal(
  staggerIndex = 0,
  onVisible?: (visible: boolean) => void,
): RefCallback<HTMLElement> {
  const observerRef = useRef<IntersectionObserver | null>(null)
  const delay = `${(staggerIndex % 4) * 90}ms`

  useEffect(() => () => observerRef.current?.disconnect(), [])

  return useCallback((element) => {
    if (!element) {
      observerRef.current?.disconnect()
      return
    }

    element.classList.add('landing-reveal')
    element.style.setProperty('--reveal-delay', delay)

    const reveal = () => {
      element.classList.add('is-visible')
      onVisible?.(true)
    }

    if (
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      window.requestAnimationFrame(reveal)
      return
    }

    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          reveal()
          observerRef.current?.disconnect()
        }
      },
      { threshold: 0.12 },
    )
    observerRef.current.observe(element)
  }, [delay, onVisible])
}

export function useCountUp(target: number, isVisible: boolean) {
  const [value, setValue] = useState(0)
  const currentValue = useRef(0)

  useEffect(() => {
    if (!isVisible) return

    const from = currentValue.current
    const startTime = performance.now()
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : 800
    let frame = 0

    function update(now: number) {
      const progress = duration === 0 ? 1 : Math.min((now - startTime) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      const nextValue = Math.round(from + (target - from) * eased)
      currentValue.current = nextValue
      setValue(nextValue)

      if (progress < 1) {
        frame = window.requestAnimationFrame(update)
      }
    }

    frame = window.requestAnimationFrame(update)
    return () => window.cancelAnimationFrame(frame)
  }, [isVisible, target])

  return value
}
