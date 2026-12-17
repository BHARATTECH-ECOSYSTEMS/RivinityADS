'use client'

import { useEffect, useRef, useState } from 'react'
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { Check, Copy } from 'lucide-react'
import { consoleShowcaseContent } from '@/data/landing'

const stepImages = [
  '/console-steps/campaign-posting.svg',
  '/console-steps/preflight-ad-tester.svg',
  '/console-steps/admin-approval.svg',
  '/console-steps/live-delivery.svg',
  '/console-steps/publisher-script-studio.svg',
]

const steps = consoleShowcaseContent.workflow.map((item, index) => ({
  title: item.title,
  caption: item.description,
  image: stepImages[index],
}))

export function ConsoleShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const [stageSize, setStageSize] = useState({ width: 0, height: 0, viewportWidth: 0 })
  const [compactViewport, setCompactViewport] = useState(false)
  const reduceMotion = useReducedMotion() ?? false
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  })
  const trackProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 28,
    bounce: 0,
  })

  useEffect(() => {
    const query = window.matchMedia('(max-height: 699px)')
    const update = () => setCompactViewport(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    const measure = () => {
      const { width, height } = stage.getBoundingClientRect()
      setStageSize({ width, height, viewportWidth: window.innerWidth })
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  useMotionValueEvent(trackProgress, 'change', (progress) => {
    const nextIndex = Math.min(steps.length - 1, Math.round(progress * (steps.length - 1)))
    setActiveIndex((current) => (current === nextIndex ? current : nextIndex))
  })

  async function copyEmbed() {
    try {
      await navigator.clipboard.writeText(consoleShowcaseContent.embedSnippet)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }

  const mobile = stageSize.viewportWidth > 0 && stageSize.viewportWidth < 640
  const gap = stageSize.viewportWidth * 0.08
  const panelWidth = mobile
    ? stageSize.viewportWidth * 0.82
    : Math.min(stageSize.viewportWidth * 0.6, stageSize.height * 1.48, 900)
  const measuredPanelWidth = panelWidth || undefined
  const measuredGap = gap || undefined
  const trackDistance = (steps.length - 1) * ((panelWidth || 0) + gap)
  const trackX = useTransform(trackProgress, [0, 1], [0, -trackDistance])
  const panelPadding = compactViewport ? 'p-6' : 'p-6 sm:p-10 lg:p-12'

  return (
    <section
      ref={sectionRef}
      id="exchange-tools"
      aria-labelledby="console-showcase-title"
      className={reduceMotion ? 'w-full py-16' : 'relative h-[500svh] w-full'}
    >
      {reduceMotion ? (
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className={`w-full rounded-[32px] bg-black text-white ${panelPadding}`}>
            <ShowcaseHeader />
            <div className="space-y-10">
              {steps.map((step, index) => (
                <article key={step.title} className="space-y-4">
                  <img
                    src={step.image}
                    alt=""
                    className="mx-auto block h-auto w-full max-w-4xl rounded-[6px] border border-white/15 object-contain"
                  />
                  <div>
                    <h3 className="text-xl font-semibold text-white">{step.title}</h3>
                    <p className="mt-1 max-w-[60ch] text-base leading-[1.6] text-white/70 md:text-lg">{step.caption}</p>
                  </div>
                  {index === steps.length - 1 && (
                    <CopyEmbedAction copyStatus={copyStatus} onCopy={copyEmbed} />
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto h-full w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="sticky top-[104px] h-[calc(100svh_-_120px)]">
            <div className={`flex h-full w-full flex-col overflow-hidden rounded-[32px] bg-black text-white ${panelPadding}`}>
              <ShowcaseHeader />
              <div
                ref={stageRef}
                className="relative -mx-6 min-h-0 w-[calc(100%+3rem)] flex-1 sm:mx-0 sm:w-full"
              >
                {panelWidth > 0 && (
                  <motion.div
                    className="absolute inset-y-0 flex items-center"
                    style={{
                      left: `calc(50% - ${panelWidth / 2}px)`,
                      x: trackX,
                      gap: measuredGap,
                    }}
                  >
                    {steps.map((step, index) => (
                      <ShowcasePanel
                        key={step.title}
                        progress={trackProgress}
                        index={index}
                        width={measuredPanelWidth}
                        step={step}
                      />
                    ))}
                  </motion.div>
                )}
              </div>
              <div className="mt-2 flex shrink-0 items-end justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-white sm:text-lg">{steps[activeIndex].title}</h3>
                  <p className="line-clamp-2 max-w-[60ch] text-base leading-[1.6] text-white/70 md:text-lg">
                    {steps[activeIndex].caption}
                  </p>
                  {activeIndex === steps.length - 1 && (
                    <div className="mt-2">
                      <CopyEmbedAction copyStatus={copyStatus} onCopy={copyEmbed} />
                    </div>
                  )}
                </div>
                <p className="shrink-0 pb-1 text-xs font-semibold tabular-nums tracking-[0.16em] text-[var(--ra-green-on-dark)]">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
                </p>
              </div>
              <div className="mt-2 h-px shrink-0 overflow-hidden bg-white/25">
                <motion.div
                  className="h-full origin-left bg-[var(--ra-green-on-dark)]"
                  style={{ scaleX: scrollYProgress }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function ShowcaseHeader() {
  return (
    <header className="relative z-10 mx-auto mb-10 w-full max-w-7xl shrink-0">
      <p className="landing-eyebrow text-white/60">
        {consoleShowcaseContent.eyebrow}
      </p>
      <h2
        id="console-showcase-title"
        className="line-clamp-2 max-w-[20ch] text-white"
      >
        {consoleShowcaseContent.title}
      </h2>
    </header>
  )
}

function ShowcasePanel({
  progress,
  index,
  width,
  step,
}: {
  progress: MotionValue<number>
  index: number
  width: number | undefined
  step: (typeof steps)[number]
}) {
  const distance = useTransform(progress, (value) => Math.abs(value * (steps.length - 1) - index))
  const opacity = useTransform(distance, [0, 1, 2], [1, 0.3, 0])
  const scale = useTransform(distance, [0, 1, 2], [1, 0.94, 0.9])

  return (
    <motion.div
      className="shrink-0 overflow-hidden rounded-[6px] border border-white/15"
      style={{ width, aspectRatio: '148 / 100', opacity, scale }}
    >
      <img src={step.image} alt="" className="block h-full w-full object-contain" />
    </motion.div>
  )
}

function CopyEmbedAction({
  copyStatus,
  onCopy,
}: {
  copyStatus: 'idle' | 'copied' | 'error'
  onCopy: () => void
}) {
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={onCopy}
        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-black transition-colors hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
      >
        {copyStatus === 'copied' ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
        {copyStatus === 'copied'
          ? consoleShowcaseContent.embedCopiedLabel
          : consoleShowcaseContent.embedCopyLabel}
      </button>
      <span aria-live="polite" role="status" className="text-xs text-white/70">
        {copyStatus === 'copied'
          ? consoleShowcaseContent.embedCopyAnnouncement
          : copyStatus === 'error'
            ? consoleShowcaseContent.embedErrorLabel
            : ''}
      </span>
    </div>
  )
}
