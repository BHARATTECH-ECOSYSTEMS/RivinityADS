'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { ArrowLeft, ChevronDown, CircleCheck, Info, Layers, Megaphone, MoreHorizontal, PanelTop, Plus, Sparkles, X, ListChecks, SlidersHorizontal } from 'lucide-react'
import { campaignTemplates } from './campaignTemplates'
import { readEntries } from './ManagerTools'
import { mockCountries } from './locationSuggestions'

import { blank, newGroup, newAd, type Draft, getCampaign, persistCampaign, logChange } from './managerData'
const steps = ['Campaign', 'Ad group', 'Ad', 'Review']
const icons = [Megaphone, Layers, PanelTop, CircleCheck]
type Ad = ReturnType<typeof newAd>

function Field({ name, note, tip, children }: { name: string; note?: string; tip?: string; children: ReactNode }) {
  return (
    <div className="am-field">
      <div className="am-label">
        {name}
        {note && <small>{note}</small>}
        {tip && (
          <span className="am-info" tabIndex={0} aria-label={tip} role="img">
            <Info size={15} />
            <span>{tip}</span>
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

function Preview({ ad }: { ad: Ad }) {
  return (
    <div className="am-preview">
      <div>
        <small>Sponsored</small>
        <strong>{ad.brand || 'Advertiser name'}</strong>
        <h3>{ad.title || 'Your ad title'}</h3>
        <p>{ad.copy || 'Your description will appear here.'}</p>
        {/^https:\/\/[^/]+/i.test(ad.url) && (
          <a href={ad.url} target="_blank" rel="noopener noreferrer">
            Learn more ↗
          </a>
        )}
      </div>
      {ad.image && (
        // eslint-disable-next-line @next/next/no-img-element -- local image preview
        <img src={ad.image} alt="Ad creative" />
      )}
    </div>
  )
}

export function NewCampaignStart({
  id = 'local',
  initialStep = 0,
  groupIndex = 0,
  adIndex = 0,
}: {
  id?: string
  initialStep?: number
  groupIndex?: number
  adIndex?: number
}) {
  const router = useRouter()
  const [draft, setDraft] = useState(blank)
  const [step, setStep] = useState(0)
  const [gi, setGroup] = useState(0)
  const [ai, setAd] = useState(0)
  const [saved, setSaved] = useState('')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [uploading, setUploading] = useState(false)
  const tools = useRef<HTMLDialogElement>(null)
  const confirmation = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const products = ready ? readEntries('products') : []
  const audiences = ready ? readEntries('audiences') : []
  const group = draft.groups[gi]
  const ad = group.ads[ai]
  const conversions = draft.objective === 'Conversions'
  const billing = conversions ? draft.billing : draft.objective === 'Clicks' ? 'Clicks' : 'Impressions'
  const today = new Date()
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const cost = '₹' + Number(draft.amount).toLocaleString('en-IN')
  const update = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setError('')
    setSaved('Saving…')
  }
  function editGroup(patch: Partial<typeof group>) {
    update({ groups: draft.groups.map((g, i) => (i === gi ? { ...g, ...patch } : g)) })
  }
  function editAd(patch: Partial<Ad>) {
    editGroup({ ads: group.ads.map((a, i) => (i === ai ? { ...a, ...patch } : a)) })
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const data = getCampaign(id)?.draft
        if (data) {
          if (data.groups?.length && data.groups.every((g) => g.ads?.length)) {
            setDraft({ ...blank(), ...data })
            setStep(initialStep)
            if (data.groups[groupIndex]?.ads[adIndex]) {
              setGroup(groupIndex)
              setAd(adIndex)
            }
          }
        }
      } catch {
        setSaved('Draft unavailable')
      }
      setReady(true)
    }, 0)
    return () => clearTimeout(timer)
  }, [id, initialStep, groupIndex, adIndex])

  useEffect(() => {
    if (!ready || done) return
    try {
      persistCampaign(id, draft)
      const timer = setTimeout(() => setSaved('Saved in this browser'), 300)
      return () => clearTimeout(timer)
    } catch {
      const timer = setTimeout(() => setSaved('Not saved. Check available storage.'), 0)
      return () => clearTimeout(timer)
    }
  }, [draft, ready, done, id])

  function go(next: number, groupIndex = gi, adIndex = ai) {
    if (uploading) return
    setGroup(groupIndex)
    setAd(adIndex)
    setStep(next)
    setError('')
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
  }

  function issue(index: number, g = group, a = ad) {
    if (index === 0) {
      if (!draft.name.trim()) return 'Enter a campaign name.'
      if (conversions && !draft.event) return 'Choose a conversion event.'
      if (
        !(Number(draft.amount) >= 0.01) ||
        !Number.isFinite(Number(draft.amount)) ||
        !/^\d+(\.\d{1,2})?$/.test(draft.amount)
      )
        return 'Enter a positive amount with up to two decimal places.'
      if (!draft.start || draft.start < localDate) return 'Choose today or a future start date.'
      if (draft.period === 'Campaign total' && !draft.end) return 'Choose an end date for your total budget.'
      if (draft.end && draft.end < draft.start) return 'Choose an end date on or after your start date.'
      if (!draft.countries.length) return 'Select at least one country.'
    }
    if (index === 1 && !g.name.trim()) return 'Enter an ad group name.'
    if (index === 2) {
      if (draft.type === 'Product feed' && !a.product) return 'Choose a product for this ad.'
      if (!a.name.trim() || !a.brand.trim()) return 'Add an ad name and advertiser name.'
      if (!a.title.trim() || !a.copy.trim()) return 'Enter a title and description for your ad.'
      try {
        if (new URL(a.url).protocol !== 'https:') return 'Use a secure link starting with https://.'
      } catch {
        return 'Enter a valid destination URL starting with https://.'
      }
      if (!a.image) return 'Upload an image for your ad.'
    }
    return ''
  }

  function advance() {
    const message = issue(step)
    if (message) {
      setError(message)
      return
    }
    if (step < 3) {
      go(step + 1)
      return
    }
    const campaignIssue = issue(0)
    if (campaignIssue) {
      go(0)
      setError(campaignIssue)
      return
    }
    for (const [i, g] of draft.groups.entries()) {
      if (issue(1, g)) {
        go(1, i, 0)
        setError(issue(1, g))
        return
      }
      for (const [j, a] of g.ads.entries()) {
        const problem = issue(2, g, a)
        if (problem) {
          go(2, i, j)
          setError(problem)
          return
        }
      }
    }
    confirmation.current?.showModal()
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setError('Choose a JPG, PNG or WebP image up to 8 MB.')
      return
    }
    setUploading(true)
    try {
      const bitmap = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const ratio = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      setSaved('Saving…')
      const image = canvas.toDataURL('image/webp', 0.85)
      setDraft((d) => ({
        ...d,
        groups: d.groups.map((g, i) =>
          i !== gi
            ? g
            : {
                ...g,
                ads: g.ads.map((a, j) => (j === ai ? { ...a, image } : a)),
              },
        ),
      }))
      setError('')
    } catch {
      setError('This image could not be read. Choose a different file.')
    } finally {
      setUploading(false)
    }
  }

  if (!ready)
    return (
      <p className="am-loading" role="status">
        Opening draft…
      </p>
    )
  if (done)
    return (
      <main className="am-complete">
        <CircleCheck size={36} />
        <h1>Campaign complete</h1>
        <p>You finished setting up “{draft.name}” in the demo. No ads were delivered and no payment was taken.</p>
        <div className="am-row">
          <Link className="am-btn" href="/overview?view=campaigns">
            View campaigns
          </Link>
          <button
            className="am-btn am-primary"
            onClick={() => {
              router.push('/campaigns/new?id=' + crypto.randomUUID())
            }}
          >
            Create another
          </button>
        </div>
      </main>
    )

  return (
    <div className="am-workspace">
      <aside className="am-nav">
        <nav aria-label="Campaign steps">
          {steps.map((label, i) => {
            const Icon = icons[i]
            return (
              <button
                key={label}
                disabled={uploading}
                type="button"
                aria-current={step === i ? 'step' : undefined}
                onClick={() => go(i)}
              >
                <Icon size={17} />
                {label}
              </button>
            )
          })}
        </nav>
        <button
          className="am-tools"
          disabled={uploading}
          aria-label="More options"
          type="button"
          onClick={() => tools.current?.showModal()}
        >
          <MoreHorizontal size={17} />
          <span>More options</span>
        </button>
      </aside>
      <main className="am-main">
        <h1 ref={heading} tabIndex={-1}>
          {steps[step]}
        </h1>
        <form
          id="guided-campaign"
          onSubmit={(e) => {
            e.preventDefault()
            advance()
          }}
        >
          {step === 0 && (
            <>
              <section>
                <h2>Details</h2>
                <Field name="Campaign name" note="Required">
                  <input
                    aria-label="Campaign name"
                    required
                    placeholder="New traffic campaign"
                    maxLength={140}
                    value={draft.name}
                    onChange={(e) => update({ name: e.target.value })}
                  />
                </Field>
                <Field
                  name="Campaign type"
                  tip="Standard campaigns use individual ads with an image, text and a link."
                >
                  <select
                    aria-label="Campaign type"
                    value={draft.type}
                    onChange={(e) => update({ type: e.target.value })}
                  >
                    <option>Standard</option>
                    <option>Product feed</option>
                  </select>
                </Field>
                <Field name="Objective" tip="Choose the result you want to optimize for.">
                  <select
                    aria-label="Objective"
                    value={draft.objective}
                    onChange={(e) => update({ objective: e.target.value })}
                  >
                    <option>Views</option>
                    <option>Clicks</option>
                    <option>Conversions</option>
                  </select>
                </Field>
                {conversions && (
                  <Field
                    name="Conversion event"
                    note="Required"
                    tip="Choose the action you want a visitor to take on your site."
                  >
                    <div className="am-row">
                      <select
                        aria-label="Conversion event"
                        required
                        value={draft.event}
                        onChange={(e) => update({ event: e.target.value })}
                      >
                        <option value="">Select an event</option>
                        <option>Purchase</option>
                        <option>Lead</option>
                        <option>Sign up</option>
                        <option>Add to cart</option>
                      </select>
                      <button
                        type="button"
                        aria-label="Clear conversion event"
                        onClick={() => update({ event: '' })}
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </Field>
                )}
                <Field
                  name={`Billed by ${billing.toLowerCase()}`}
                  tip={
                    billing === 'Clicks'
                      ? 'Cost per click (CPC) counts valid clicks.'
                      : 'Cost per thousand impressions (CPM) counts ad views.'
                  }
                >
                  {conversions && (
                    <select
                      aria-label="Billing method"
                      value={draft.billing}
                      onChange={(e) => update({ billing: e.target.value })}
                    >
                      <option>Clicks</option>
                      <option>Impressions</option>
                    </select>
                  )}
                </Field>
                <Field
                  name="Tracking parameters"
                  note="Optional"
                  tip="Add query parameters to identify visits from this campaign."
                >
                  <input
                    aria-label="Tracking parameters"
                    placeholder="utm_campaign={campaign_id}"
                    value={draft.tracking}
                    onChange={(e) => update({ tracking: e.target.value })}
                  />
                </Field>
                <div className="am-field">
                  <div className="am-label">
                    Creative enhancement <Sparkles size={16} />
                  </div>
                  <button
                    type="button"
                    className="am-switch"
                    role="switch"
                    aria-label="Creative enhancement"
                    aria-checked={draft.enhance}
                    onClick={() => update({ enhance: !draft.enhance })}
                  >
                    <i />
                    {draft.enhance ? 'On' : 'Off'}
                  </button>
                  <p>
                    Allow variations of your title and description for different audiences and languages. This demo
                    saves your preference only.
                  </p>
                </div>
              </section>
              <section>
                <h2>Budget and schedule</h2>
                <div className="am-pair">
                  <Field name="Budget type">
                    <select
                      aria-label="Budget type"
                      value={draft.period}
                      onChange={(e) => update({ period: e.target.value })}
                    >
                      <option>Daily</option>
                      <option>Campaign total</option>
                    </select>
                  </Field>
                  <Field name="Budget (INR)" note="Required">
                    <input
                      aria-label="Budget (INR)"
                      type="number"
                      min=".01"
                      step=".01"
                      required
                      placeholder="0.00"
                      value={draft.amount}
                      onChange={(e) => update({ amount: e.target.value })}
                    />
                  </Field>
                </div>
                <div className="am-pair">
                  <Field name="Start date" note="Required">
                    <input
                      aria-label="Start date"
                      type="date"
                      min={localDate}
                      required
                      value={draft.start}
                      onChange={(e) => update({ start: e.target.value })}
                    />
                  </Field>
                  <Field name="End date" note={draft.period === 'Daily' ? 'Optional' : 'Required'}>
                    <input
                      aria-label="End date"
                      type="date"
                      min={draft.start}
                      required={draft.period !== 'Daily'}
                      value={draft.end}
                      onChange={(e) => update({ end: e.target.value })}
                    />
                  </Field>
                </div>
              </section>
              <section>
                <h2>Targeting</h2>
                <Field name="Countries" note="Required">
                  <select
                    aria-label="Countries"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) update({ countries: [...draft.countries, e.target.value] })
                    }}
                  >
                    <option value="">Select countries</option>
                    {mockCountries
                      .filter((c) => !draft.countries.includes(c))
                      .map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                  </select>
                  <div className="am-tags">
                    {draft.countries.map((c) => (
                      <button
                        key={c}
                        aria-label={`Remove ${c}`}
                        type="button"
                        onClick={() => update({ countries: draft.countries.filter((x) => x !== c) })}
                      >
                        {c}
                        <X size={13} />
                      </button>
                    ))}
                  </div>
                </Field>
                <Field name="Custom audience" note="Optional">
                  <select
                    aria-label="Custom audience"
                    value={draft.audience}
                    onChange={(e) => update({ audience: e.target.value })}
                  >
                    <option value="">All audiences</option>
                    {audiences.map((item) => (
                      <option key={item.name}>{item.name}</option>
                    ))}
                  </select>
                  <Link href="/overview?view=audiences">Manage audiences →</Link>
                </Field>
                <Field name="Platforms" note="Optional">
                  <select
                    aria-label="Platforms"
                    value={draft.platform}
                    onChange={(e) => update({ platform: e.target.value })}
                  >
                    <option>All platforms</option>
                    <option>Web</option>
                    <option>iOS</option>
                    <option>Android</option>
                  </select>
                </Field>
              </section>
            </>
          )}
          {step === 1 && (
            <section>
              <h2>Details</h2>
              {draft.groups.length > 1 && (
                <Field name="Ad group">
                  <select
                    aria-label="Ad group"
                    value={gi}
                    disabled={uploading}
                    onChange={(e) => go(1, Number(e.target.value), 0)}
                  >
                    {draft.groups.map((g, i) => (
                      <option key={i} value={i}>
                        {g.name || `Ad group ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field name="Ad group name" note="Required">
                <input
                  aria-label="Ad group name"
                  placeholder="New ad group"
                  required
                  value={group.name}
                  onChange={(e) => editGroup({ name: e.target.value })}
                />
              </Field>
              <Field
                name="Context hints"
                note="Optional"
                tip="These phrases describe relevance. They are not exact keyword matches."
              >
                <p>Describe who your product helps and when they might need it. Enter one phrase per line.</p>
                <textarea
                  aria-label="Context hints"
                  rows={5}
                  placeholder="Lightweight running shoes for first-time marathon runners"
                  value={group.context}
                  onChange={(e) => editGroup({ context: e.target.value })}
                />
              </Field>
            </section>
          )}
          {step === 2 && (
            <>
              <section>
                <h2>Details</h2>
                <Field name="Ad group">
                  <select
                    aria-label="Ad group"
                    value={gi}
                    disabled={uploading}
                    onChange={(e) => go(2, Number(e.target.value), 0)}
                  >
                    {draft.groups.map((g, i) => (
                      <option key={i} value={i}>
                        {g.name || `Ad group ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </Field>
                {group.ads.length > 1 && (
                  <Field name="Ad">
                    <select
                      aria-label="Ad"
                      value={ai}
                      disabled={uploading}
                      onChange={(e) => go(2, gi, Number(e.target.value))}
                    >
                      {group.ads.map((a, j) => (
                        <option key={j} value={j}>
                          {a.name || `Ad ${j + 1}`}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                {draft.type === 'Product feed' && (
                  <Field name="Product" note="Required">
                    <select
                      aria-label="Product"
                      required
                      value={ad.product || ''}
                      onChange={(e) => {
                        const product = products.find((item) => item.name === e.target.value)
                        if (product)
                          editAd({
                            product: product.name,
                            title: product.name,
                            copy: product.value,
                            url: product.url || '',
                            name: ad.name || product.name,
                          })
                        else editAd({ product: '' })
                      }}
                    >
                      <option value="">Select a product</option>
                      {products.map((item) => (
                        <option key={item.name}>{item.name}</option>
                      ))}
                    </select>
                    <Link href="/overview?view=products">Manage products →</Link>
                  </Field>
                )}
                <Field name="Ad name" note="Required">
                  <input
                    aria-label="Ad name"
                    required
                    placeholder="New ad"
                    value={ad.name}
                    onChange={(e) => editAd({ name: e.target.value })}
                  />
                </Field>
                <Field name="Advertiser name" note="Required">
                  <input
                    aria-label="Advertiser name"
                    required
                    placeholder="Your business name"
                    value={ad.brand}
                    onChange={(e) => editAd({ brand: e.target.value })}
                  />
                </Field>
                <Field name="Destination URL" note="Required">
                  <input
                    aria-label="Destination URL"
                    required
                    type="url"
                    placeholder="https://example.com"
                    value={ad.url}
                    onChange={(e) => editAd({ url: e.target.value })}
                  />
                </Field>
              </section>
              <section>
                <h2>Creative</h2>
                <Field name="Title" note="Required">
                  <input
                    aria-label="Title"
                    required
                    placeholder="What are you offering?"
                    value={ad.title}
                    onChange={(e) => editAd({ title: e.target.value })}
                  />
                </Field>
                <Field name="Description" note="Required">
                  <textarea
                    aria-label="Description"
                    rows={3}
                    required
                    placeholder="Explain how your product helps customers."
                    value={ad.copy}
                    onChange={(e) => editAd({ copy: e.target.value })}
                  />
                </Field>
                <Field name="Image" note="Required">
                  <div className="am-row">
                    <label className="am-btn am-upload">
                      {uploading ? 'Uploading…' : ad.image ? 'Replace image' : 'Upload image'}
                      <input
                        aria-label="Upload image"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploading}
                        onChange={upload}
                      />
                    </label>
                    {ad.image && (
                      <button type="button" disabled={uploading} onClick={() => editAd({ image: '' })}>
                        Remove
                      </button>
                    )}
                  </div>
                  <p>JPG, PNG or WebP, up to 8 MB.</p>
                </Field>
              </section>
              <section>
                <h2>Ad preview</h2>
                <Preview ad={ad} />
              </section>
            </>
          )}
          {step === 3 && (
            <>
              <section>
                <div className="am-row">
                  <h2>{draft.name || 'Untitled campaign'}</h2>
                  <button type="button" onClick={() => go(0)}>
                    Edit campaign
                  </button>
                </div>
                <dl>
                  {[
                    ['Campaign type', draft.type],
                    ['Custom audience', draft.audience || 'All audiences'],
                    ['Objective', draft.objective],
                    ...(conversions ? [['Conversion event', draft.event]] : []),
                    ['Billing', billing],
                    ['Tracking parameters', draft.tracking || 'None'],
                    ['Creative enhancement', draft.enhance ? 'On' : 'Off'],
                    [draft.period + ' budget', draft.amount ? cost : ''],
                    ['Start date', draft.start],
                    ['End date', draft.end || 'Ongoing'],
                    ['Countries', draft.countries.join(', ')],
                    ['Platforms', draft.platform],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || 'Not set'}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              {draft.groups.map((g, i) => (
                <section key={i}>
                  <div className="am-row">
                    <h2>{g.name || `Ad group ${i + 1}`}</h2>
                    <button type="button" onClick={() => go(1, i, 0)}>
                      Edit group
                    </button>
                    {draft.groups.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove group"
                        onClick={() => {
                          update({ groups: draft.groups.filter((_, k) => k !== i) })
                          setGroup(0)
                          setAd(0)
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {g.context && <p className="am-context">{g.context}</p>}
                  {g.ads.map((a, j) => (
                    <div className="am-field" key={j}>
                      <div className="am-row">
                        <h3>{a.name || `Ad ${j + 1}`}</h3>
                        <button type="button" onClick={() => go(2, i, j)}>
                          Edit ad
                        </button>
                        {g.ads.length > 1 && (
                          <button
                            type="button"
                            aria-label="Remove ad"
                            onClick={() => {
                              update({
                                groups: draft.groups.map((row, k) =>
                                  k === i ? { ...g, ads: g.ads.filter((_, n) => n !== j) } : row,
                                ),
                              })
                              setAd(0)
                            }}
                          >
                            <X size={16} />
                          </button>
                        )}
                      </div>
                      <Preview ad={a} />
                      <p>{a.url}</p>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="am-btn"
                    onClick={() => {
                      update({
                        groups: draft.groups.map((row, k) => (k === i ? { ...g, ads: [...g.ads, newAd()] } : row)),
                      })
                      go(2, i, g.ads.length)
                    }}
                  >
                    <Plus size={16} />
                    Add ad
                  </button>
                </section>
              ))}
              <button
                type="button"
                className="am-btn"
                onClick={() => {
                  update({ groups: [...draft.groups, newGroup()] })
                  go(1, draft.groups.length, 0)
                }}
              >
                <Plus size={16} />
                Add ad group
              </button>
              <p>This demo stores your draft in this browser. No ads will run and you won’t be charged.</p>
            </>
          )}
        </form>
      </main>

      <footer className="am-bottom">
        {error ? <span role="alert">{error}</span> : <span role="status">{saved}</span>}
        {step > 0 && (
          <button type="button" className="am-btn" onClick={() => go(step - 1)}>
            <ArrowLeft size={15} />
            Back
          </button>
        )}
        <button className="am-btn am-primary" form="guided-campaign" type="submit" disabled={uploading}>
          {step === 3 ? 'Submit for review' : step === 2 ? 'Review campaign' : `Next: ${steps[step + 1]}`}
        </button>
      </footer>
      <dialog ref={tools} className="am-modal" aria-label="More options">
        <div className="am-row">
          <h2>More options</h2>
          <button aria-label="Close" onClick={() => tools.current?.close()}>
            <X size={18} />
          </button>
        </div>
        <p>These tools use separate drafts. Your guided campaign stays in this browser.</p>
        <Link href="/campaigns/new/ai">
          <Sparkles size={18} />
          Campaign assistant
        </Link>
        <Link href="/campaigns/new/manual">
          <ListChecks size={18} />
          Manual setup
        </Link>
        <Link href="/campaigns/new/advanced">
          <SlidersHorizontal size={18} />
          Advanced setup
        </Link>
        <details>
          <summary>
            Start from a template
            <ChevronDown size={16} />
          </summary>
          {campaignTemplates.map((t) => (
            <Link key={t.id} href={`/campaigns/new/manual?template=${t.id}`}>
              {t.name}
              <small>{t.description}</small>
            </Link>
          ))}
        </details>
      </dialog>
      <dialog ref={confirmation} className="am-modal" aria-label="Confirm submission">
        <h2>Submit campaign for review?</h2>
        <p>This completes the demo for “{draft.name}”. No ads will run and you won’t be charged.</p>
        <div className="am-row">
          <button className="am-btn" onClick={() => confirmation.current?.close()}>
            Cancel
          </button>
          <button
            className="am-btn am-primary"
            onClick={() => {
              confirmation.current?.close()
              try {
                persistCampaign(id, draft, 'Pending')
                logChange('Submitted for demo review', draft.name)
                setDone(true)
              } catch {
                setError('Unable to save this campaign. Check your browser storage.')
              }
              window.scrollTo(0, 0)
            }}
          >
            Confirm
          </button>
        </div>
      </dialog>
    </div>
  )
}
