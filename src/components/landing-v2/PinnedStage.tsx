'use client'

import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  type MotionValue,
} from 'motion/react'

type PinnedStageRenderProps = {
  progress: MotionValue<number>
  activeIndex: number
}

type PinnedStageProps = {
  steps: number
  heightPerStep?: number
  children: (props: PinnedStageRenderProps) => ReactNode
}

export function PinnedStage({ steps, heightPerStep = 80, children }: PinnedStageProps) {
  const outerRef = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion() ?? false
  const [activeIndex, setActiveIndex] = useState(0)
  const { scrollYProgress } = useScroll({
    target: outerRef,
    offset: ['start start', 'end end'],
  })
  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 28,
    bounce: 0,
  })
  const completedProgress = useMotionValue(1)

  useMotionValueEvent(progress, 'change', (value) => {
    const nextIndex = Math.max(0, Math.min(steps - 1, Math.floor(value * steps)))
    setActiveIndex((current) => current === nextIndex ? current : nextIndex)
  })

  const effectiveActiveIndex = reduceMotion ? steps - 1 : activeIndex

  return (
    <div
      ref={outerRef}
      className="w-full"
      style={{ height: reduceMotion ? 'auto' : `${steps * heightPerStep}svh` }}
    >
      <div className={reduceMotion ? 'relative h-auto' : 'sticky top-[104px] h-[calc(100svh_-_120px)]'}>
        <div className="mx-auto h-full w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          {children({
            progress: reduceMotion ? completedProgress : progress,
            activeIndex: effectiveActiveIndex,
          })}
        </div>
      </div>
    </div>
  )
}
