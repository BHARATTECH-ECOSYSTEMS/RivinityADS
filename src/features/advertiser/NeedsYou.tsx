'use client'

import { useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, CircleAlert, FilePen, Hourglass, Target, X } from 'lucide-react'
import { readEntries } from './ManagerTools'
import type { RecordData } from './managerData'

type Item = { key: string; tag: string; icon: typeof Target; title: string; body: string; cta: string; href: string; required?: boolean }
const dismissedKey = 'rivinityads.overview.dismissed'

function readDismissed(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(dismissedKey) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/**
 * What is waiting on the advertiser, worked out from what is saved in this browser:
 * the balance, each draft, each campaign in review, and conversion setup. Suggestions
 * can be dismissed; the required balance item cannot.
 */
export function NeedsYou({ records }: { records: RecordData[] }) {
  const router = useRouter()
  const [dismissed, setDismissed] = useState(readDismissed)
  const hasEvents = readEntries('events').length > 0
  const name = (r: RecordData) => r.draft.name || 'Untitled campaign'
  const all: Item[] = [
    { key: 'funds', tag: 'Billing', icon: CircleAlert, required: true, title: 'Add funds to your balance', body: 'Your ads credit balance is ₹0.00, so campaigns cannot spend.', cta: 'Add funds', href: '/overview?view=billing&tab=funds' },
    ...records
      .filter((r) => r.status === 'Draft')
      .map((r) => ({ key: 'draft-' + r.id, tag: 'Draft', icon: FilePen, title: 'Finish ' + name(r), body: 'Complete the creative and schedule, then submit for review.', cta: 'Continue', href: '/campaigns/new?id=' + r.id })),
    ...records
      .filter((r) => r.status === 'Pending')
      .map((r) => ({ key: 'review-' + r.id, tag: 'In review', icon: Hourglass, title: name(r) + ' is in review', body: 'Review usually takes a few hours. You can still edit while you wait.', cta: 'View', href: '/campaigns/new?id=' + r.id })),
    ...(hasEvents ? [] : [{ key: 'events', tag: 'Suggested', icon: Target, title: 'Set up conversions', body: 'Track valuable actions to measure results and invest in what works.', cta: 'Set up', href: '/overview?view=events' }]),
  ]
  const items = all.filter((item) => item.required || !dismissed.includes(item.key))

  function dismiss(key: string) {
    const next = [...dismissed, key]
    setDismissed(next)
    try {
      localStorage.setItem(dismissedKey, JSON.stringify(next))
    } catch {
      // Without storage the item simply comes back next visit.
    }
  }
  function onKey(e: KeyboardEvent<HTMLLIElement>, item: Item) {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter') router.push(item.href)
    if ((e.key === 'Escape' || e.key === 'Delete') && !item.required) dismiss(item.key)
  }

  return (
    <section className="ov-needs ov-glass" aria-labelledby="needs-you-title">
      <div className="ov-needs-head">
        <h2 id="needs-you-title">Needs you</h2>
        <span className="ov-lime-count">{items.length}</span>
      </div>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.key} tabIndex={0} onKeyDown={(e) => onKey(e, item)} aria-label={item.title}>
              <div className="ov-needs-top">
                <span className={item.required ? 'ov-tag is-required' : 'ov-tag'}>
                  <item.icon size={12} />
                  {item.tag}
                </span>
                {!item.required && (
                  <button className="ov-needs-x" aria-label={'Dismiss ' + item.title} onClick={() => dismiss(item.key)}>
                    <X size={14} />
                  </button>
                )}
              </div>
              <strong>{item.title}</strong>
              <p>{item.body}</p>
              <Link className="am-btn" href={item.href} tabIndex={-1}>
                {item.cta}
                <ArrowRight size={14} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ov-needs-empty">You are all caught up.</p>
      )}
      <p className="ov-keys" aria-hidden="true">
        <kbd>↵</kbd> open <kbd>Esc</kbd> dismiss
      </p>
    </section>
  )
}
