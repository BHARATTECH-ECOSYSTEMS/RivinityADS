'use client'

import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Check, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'

type Decision = 'pending' | 'approved' | 'rejected'
type Review = { decision: Decision; note: string }
type Who = 'campaign' | 'site'

const PENDING: Review = { decision: 'pending', note: '' }

// The same two checks the real campaign wizard runs (HTTPS, headline <= 40).
const CAMPAIGN_CHECKS = ['HTTPS landing page', 'Headline 31/40 characters']
const SITE_CHECKS = ['Ownership tag found']

const ADVERTISER_STEPS = [
  { title: 'Build a campaign', body: 'By hand, with the AI assistant, or in advanced mode.' },
  { title: 'Add funds', body: 'Pay by UPI, card or wallet.' },
  { title: 'Submit for review', body: 'Rivinity checks it before it can run.' },
]

const PUBLISHER_STEPS = [
  { title: 'Add your website', body: 'Verify that you own it.' },
  { title: 'Create a placement', body: 'Pick a format and copy the ad tag.' },
  { title: 'Get paid', body: 'Payouts by UPI or bank transfer.' },
]

/* -------------------------------------------------------------------------- */

function Badge({ decision, pendingLabel }: { decision: Decision; pendingLabel: string }) {
  const label = decision === 'pending' ? pendingLabel : decision === 'approved' ? 'Approved' : 'Rejected'
  const styles = decision === 'rejected'
    ? 'rounded-full border border-white/70 px-2 py-0.5 text-white'
    : decision === 'approved'
      ? 'text-[var(--ra-green-on-dark)]'
      : 'text-white'
  return (
    <motion.span
      key={decision}
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22 }}
      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${styles}`}
    >
      {decision === 'rejected' ? (
        <X size={11} aria-hidden="true" />
      ) : (
        <span
          aria-hidden="true"
          className={`size-1.5 rounded-full ${
            decision === 'approved' ? 'bg-[var(--ra-green-on-dark)]' : 'bg-[var(--ra-orange)]'
          }`}
        />
      )}
      <span>{label}</span>
    </motion.span>
  )
}

function SidePanel({
  eyebrow,
  title,
  steps,
  children,
}: {
  eyebrow: string
  title: string
  steps: ReadonlyArray<{ title: string; body: string }>
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      {children}
      <div className="my-3 border-t border-white/25 [@media(max-height:699px)]:my-1.5" />
      <p className="landing-eyebrow text-white/60">{eyebrow}</p>
      <h4 className="mt-0 text-base font-semibold text-white">{title}</h4>
      <ol className="mt-2 space-y-1.5 [@media(max-height:699px)]:mt-1 [@media(max-height:699px)]:space-y-1">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-2">
            <span className="mt-px text-[11px] font-semibold tabular-nums text-white/55">0{i + 1}</span>
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold leading-4 text-white">{step.title}</span>
              <span className="block text-[11px] leading-4 text-white/55 [@media(max-height:699px)]:hidden">{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function QueueItem({
  kind,
  title,
  checks,
  review,
  rejecting,
  draft,
  onDraft,
  onApprove,
  onStartReject,
  onSend,
  onCancel,
  onUndo,
}: {
  kind: string
  title: string
  checks: string[]
  review: Review
  rejecting: boolean
  draft: string
  onDraft: (value: string) => void
  onApprove: () => void
  onStartReject: () => void
  onSend: () => void
  onCancel: () => void
  onUndo: () => void
}) {
  const decided = review.decision !== 'pending'
  return (
    <div className="text-black">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-black/55">{kind}</p>
          <p className="truncate text-sm font-semibold text-black">{title}</p>
        </div>
        {decided && (
          <button
            type="button"
            onClick={onUndo}
            className="shrink-0 text-[11px] text-black/60 underline-offset-2 hover:text-black hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            Undo
          </button>
        )}
      </div>

      <ul className="mt-2 space-y-1">
        {checks.map((check) => (
          <li key={check} className="flex items-center gap-1.5 text-xs text-black/65">
            <Check size={12} strokeWidth={3} aria-hidden="true" className="text-[var(--ra-green)]" />
            {check}
          </li>
        ))}
      </ul>

      {review.decision === 'pending' && !rejecting && (
        <div className="mt-3 flex gap-2 [@media(max-height:699px)]:mt-2">
          <button
            type="button"
            onClick={onApprove}
            className="rounded-full bg-black px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            Approve
          </button>
          <button
            type="button"
            onClick={onStartReject}
            className="rounded-full border border-black/50 bg-transparent px-4 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            Reject
          </button>
        </div>
      )}

      {review.decision === 'pending' && rejecting && (
        <div className="mt-3 [@media(max-height:699px)]:mt-2">
          <label className="text-[11px] text-black/60">
            Reason for rejection (required)
            <input
              autoFocus
              value={draft}
              onChange={(event) => onDraft(event.target.value)}
              placeholder="e.g. Landing page doesn’t match the ad"
              className="mt-1 w-full rounded-none border-0 border-b border-black/50 bg-transparent px-0 py-1.5 text-xs text-black placeholder:text-black/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
            />
          </label>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={draft.trim().length === 0}
              onClick={onSend}
              className="rounded-full bg-black px-4 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:bg-black/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
            >
              Send back
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full border border-black/50 bg-transparent px-3 py-1.5 text-xs text-black hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <p
        className={`mt-3 inline-flex items-center gap-1.5 text-xs font-semibold [@media(max-height:699px)]:mt-2 ${
          review.decision === 'rejected'
            ? 'rounded-full border border-black/50 px-2 py-1 text-black'
            : review.decision === 'approved'
              ? 'text-[var(--ra-green)]'
              : 'text-black'
        }`}
      >
        {review.decision === 'rejected' ? (
          <X size={12} aria-hidden="true" />
        ) : (
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${
              review.decision === 'pending' ? 'bg-[var(--ra-orange)]' : 'bg-[var(--ra-green)]'
            }`}
          />
        )}
        {review.decision === 'pending'
          ? 'Pending'
          : review.decision === 'approved'
            ? 'Approved'
            : `Rejected: ${review.note}`}
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------------- */

export function ExchangeArchitecture() {
  const reduce = useReducedMotion() ?? false
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { amount: 0.35 })
  const [campaign, setCampaign] = useState<Review>(PENDING)
  const [site, setSite] = useState<Review>(PENDING)
  const [currentItem, setCurrentItem] = useState<Who>('campaign')
  const [rejecting, setRejecting] = useState<Who | null>(null)
  const [draft, setDraft] = useState('')
  const [auto, setAuto] = useState(true)

  const running = auto && !reduce && inView

  // The demo plays by itself until the visitor takes over.
  useEffect(() => {
    if (!running) return
    let delay = 1900
    let action: () => void
    if (campaign.decision === 'pending') {
      action = () => {
        setCampaign({ decision: 'approved', note: '' })
        setCurrentItem('site')
      }
    } else if (site.decision === 'pending') {
      action = () => setSite({ decision: 'approved', note: '' })
    } else {
      delay = 4200
      action = () => {
        setCampaign(PENDING)
        setSite(PENDING)
        setCurrentItem('campaign')
      }
    }
    const timer = setTimeout(action, delay)
    return () => clearTimeout(timer)
  }, [running, campaign, site])

  function decide(who: Who, decision: Decision, note = '') {
    setAuto(false)
    const value: Review = { decision, note }
    if (who === 'campaign') setCampaign(value)
    else setSite(value)
    if (who === 'campaign' && site.decision === 'pending') setCurrentItem('site')
    else if (who === 'site' && campaign.decision === 'pending') setCurrentItem('campaign')
    setRejecting(null)
    setDraft('')
  }

  function toggleAuto() {
    if (auto) {
      setAuto(false)
    } else {
      setCampaign(PENDING)
      setSite(PENDING)
      setCurrentItem('campaign')
      setRejecting(null)
      setDraft('')
      setAuto(true)
    }
  }

  function resetReviews() {
    setAuto(false)
    setCampaign(PENDING)
    setSite(PENDING)
    setCurrentItem('campaign')
    setRejecting(null)
    setDraft('')
  }

  function showItem(who: Who) {
    setCurrentItem(who)
    setRejecting(null)
    setDraft('')
  }

  const live = campaign.decision === 'approved' && site.decision === 'approved'
  const waitingCount = Number(campaign.decision === 'pending') + Number(site.decision === 'pending')
  const outcome = waitingCount === 2
    ? 'Two items are waiting for review.'
    : waitingCount === 1
      ? 'One item is waiting for review.'
      : 'All items reviewed.'
  const activeReview = currentItem === 'campaign' ? campaign : site
  const activeIsCampaign = currentItem === 'campaign'

  return (
    <section ref={ref} aria-labelledby="exchange-title" className="w-full">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex w-full flex-col rounded-[32px] bg-black p-6 text-white sm:p-10 lg:h-[calc(100svh_-_128px)] lg:max-h-[calc(100svh_-_128px)] lg:p-12 [@media(max-height:699px)]:p-6">
        <header className="shrink-0">
          <h2 id="exchange-title" className="text-white">
            Organised like an exchange, not a black box.
          </h2>
          <p className="landing-subcopy text-white/60">
            Advertisers publish ads. Publishers list their sites. Rivinity reviews both sides and moves the money.
          </p>
        </header>

        <div className="relative mt-10 hidden lg:block [@media(max-height:699px)]:mt-6" aria-hidden="true">
          <span className="absolute inset-x-0 top-1 h-px bg-white/25" />
          <motion.span
            className="absolute left-0 top-1 h-px bg-[var(--ra-green-on-dark)]"
            animate={{ width: live ? '100%' : campaign.decision === 'approved' ? '50%' : '0%' }}
            transition={reduce ? { duration: 0 } : { duration: 0.4, ease: 'easeOut' }}
          />
          <div className="relative grid grid-cols-[1fr_1.15fr_1fr] gap-[18px]">
            <div className="flex h-2 items-center"><ProgressDot active={campaign.decision === 'approved'} /></div>
            <div className="flex h-2 items-center"><ProgressDot active={campaign.decision === 'approved'} /></div>
            <div className="flex h-2 items-center"><ProgressDot active={live} /></div>
          </div>
        </div>

        <div className="mt-4 grid min-h-0 grid-cols-1 gap-7 lg:mt-2 lg:flex-1 lg:grid-cols-[1fr_1.15fr_1fr] lg:gap-[18px] [@media(max-height:699px)]:gap-4">
          <aside className="order-2 min-w-0 lg:order-1 lg:self-center">
            <SidePanel eyebrow="Advertisers" title="Publish your ads" steps={ADVERTISER_STEPS}>
              <p className="text-sm font-semibold text-white">Your campaign</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-base font-semibold text-white">Spring promo</span>
                <Badge decision={campaign.decision} pendingLabel="In review" />
              </div>
              <p className="mt-1 min-h-8 text-xs leading-4 text-white/60">
                {campaign.decision === 'rejected'
                  ? `Note from Rivinity: ${campaign.note}`
                  : live
                    ? 'Funded and running.'
                    : 'Waiting for Rivinity to review it.'}
              </p>
            </SidePanel>
          </aside>

          <div className="order-1 min-w-0 lg:order-2 lg:self-center">
            <div className="relative isolate px-2 pb-2 pt-2 [@media(max-height:699px)]:p-1">
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 top-4 -z-10 rounded-lg bg-white/[0.18]" />
              <div className="rounded-lg bg-white p-3 text-black [@media(max-height:699px)]:p-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="landing-eyebrow text-black/60">Rivinity · admin</p>
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h3 className="text-lg font-semibold leading-5 text-black">Admin review</h3>
                      <p className="text-xs text-black/55">Review desk</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="mr-1 text-[11px] font-semibold tabular-nums text-black/60">
                      {activeIsCampaign ? '1 of 2' : '2 of 2'}
                    </span>
                    <button
                      type="button"
                      aria-label="Previous item"
                      onClick={() => showItem(activeIsCampaign ? 'site' : 'campaign')}
                      className="grid size-7 place-items-center rounded-full border border-black/30 text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next item"
                      onClick={() => showItem(activeIsCampaign ? 'site' : 'campaign')}
                      className="grid size-7 place-items-center rounded-full border border-black/30 text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                    >
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                    {!reduce && (
                      <button
                        type="button"
                        onClick={toggleAuto}
                        aria-label={auto ? 'Pause the demo' : 'Play the demo'}
                        className="ml-1 grid size-7 shrink-0 place-items-center rounded-full border border-black/50 text-black transition-colors hover:bg-black hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                      >
                        {auto ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2 border-t border-black/15 pt-2 [@media(max-height:699px)]:mt-1 [@media(max-height:699px)]:pt-1">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={currentItem}
                      initial={reduce ? false : { opacity: 0, x: 24 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reduce ? { opacity: 1, x: 0 } : { opacity: 0, x: -24 }}
                      transition={reduce ? { duration: 0 } : { duration: 0.4, ease: 'easeOut' }}
                    >
                      <QueueItem
                        kind={activeIsCampaign ? 'Campaign' : 'Website'}
                        title={activeIsCampaign ? 'Spring promo · Native 1.91:1' : 'fieldnotes.example'}
                        checks={activeIsCampaign ? CAMPAIGN_CHECKS : SITE_CHECKS}
                        review={activeReview}
                        rejecting={rejecting === currentItem}
                        draft={draft}
                        onDraft={setDraft}
                        onApprove={() => decide(currentItem, 'approved')}
                        onStartReject={() => {
                          setAuto(false)
                          setRejecting(currentItem)
                          setDraft('')
                        }}
                        onSend={() => decide(currentItem, 'rejected', draft.trim())}
                        onCancel={() => setRejecting(null)}
                        onUndo={() => decide(currentItem, 'pending')}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            <div className="mt-2 text-center [@media(max-height:699px)]:mt-1">
              <p aria-live={running ? 'off' : 'polite'} className="text-sm font-semibold text-white">
                {outcome}
              </p>
              {waitingCount === 0 && (
                <button
                  type="button"
                  onClick={resetReviews}
                  className="mt-1 text-xs text-white/65 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Reset
                </button>
              )}
              <p className="mt-1 text-[10px] leading-4 text-white/60">
                Try it: approve or reject, and a rejection needs a note, as in the admin console.
              </p>
            </div>
          </div>

          <aside className="order-3 min-w-0 lg:order-3 lg:self-center">
            <SidePanel eyebrow="Publishers" title="Earn from your sites" steps={PUBLISHER_STEPS}>
              <p className="text-sm font-semibold text-white">Your website</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="truncate text-base font-semibold text-white">fieldnotes.example</span>
                <Badge decision={site.decision} pendingLabel="Pending" />
              </div>
              <p className="mt-1 min-h-8 text-xs leading-4 text-white/60">
                {site.decision === 'rejected'
                  ? `Note from Rivinity: ${site.note}`
                  : live
                    ? 'Ads can run here. Earnings are paid out directly.'
                    : 'Waiting for Rivinity to approve it.'}
              </p>
            </SidePanel>
          </aside>
        </div>
        </div>
      </div>
    </section>
  )
}

function ProgressDot({ active }: { active: boolean }) {
  return (
    <span
      className={`relative z-10 size-2.5 rounded-full border ${
        active
          ? 'border-[var(--ra-green-on-dark)] bg-[var(--ra-green-on-dark)]'
          : 'border-white/60 bg-black'
      }`}
    />
  )
}
