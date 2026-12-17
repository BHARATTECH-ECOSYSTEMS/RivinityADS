'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, RotateCcw, Send } from 'lucide-react'
import { generateCampaignDraft } from '@/services/campaignAi'
import { useToast } from '@/components/shared/Toast'
import { campaignDraftStorageKey } from '@/features/advertiser/campaignTemplates'
import { createEmptyCampaignDraft, migrateCampaignDraft, type CampaignDraft, type ChatMessage } from '@/types/campaign'
import { Art } from '@/components/reel/Formats'
import '@/components/reel/reel.css'
import '@/components/reel/site.css'

const STARTERS = ['A spring sale for my shop in Mumbai', 'More visits to my online store', 'Leads for my invoicing app']

function draftFromStorage(): CampaignDraft {
  try {
    const stored = window.localStorage.getItem(campaignDraftStorageKey)
    if (!stored) return createEmptyCampaignDraft()
    const value: unknown = JSON.parse(stored)
    if (value && typeof value === 'object' && 'objective' in value && 'location' in value) {
      return migrateCampaignDraft(value)
    }
  } catch (error) {
    console.error('Unable to read campaign draft for AI assistant', error)
  }
  return createEmptyCampaignDraft()
}

export function CampaignAiAssistant() {
  const router = useRouter()
  const toast = useToast()
  const [draft, setDraft] = useState<CampaignDraft>(createEmptyCampaignDraft)
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'welcome', role: 'assistant', text: 'What would you like to advertise? Share a product or service to get started.' },
  ])
  const [quickReplies, setQuickReplies] = useState<string[]>([])
  const [, setMissingFields] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastMessage, setLastMessage] = useState('')
  const messageHistoryRef = useRef<HTMLDivElement>(null)
  const messageSequence = useRef(0)

  useEffect(() => {
    const timeout = window.setTimeout(() => setDraft(draftFromStorage()), 0)
    return () => window.clearTimeout(timeout)
  }, [])

  useEffect(() => {
    const messageHistory = messageHistoryRef.current
    messageHistory?.scrollTo({ top: messageHistory.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || loading) return
    messageSequence.current += 1
    const userMessage: ChatMessage = { id: `user-${messageSequence.current}`, role: 'user', text: trimmed }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setInput('')
    setQuickReplies([])
    setLastMessage(trimmed)
    setError('')
    setLoading(true)
    try {
      const result = await generateCampaignDraft({ messages: nextMessages, currentDraft: draft })
      setDraft(result.draft)
      setMissingFields(result.missingFields)
      setQuickReplies(result.quickReplies ?? [])
      setMessages((current) => [...current, { id: `assistant-${messageSequence.current}`, role: 'assistant', text: result.reply }])
      window.localStorage.setItem(campaignDraftStorageKey, JSON.stringify(result.draft))
    } catch (caught) {
      console.error('Campaign AI demo failed', caught)
      setError('The assistant could not update your draft. Try again.')
    } finally {
      setLoading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendMessage(input)
  }

  function continueWithDraft(review: boolean) {
    try {
      window.localStorage.setItem(campaignDraftStorageKey, JSON.stringify(draft))
      router.push(review ? '/campaigns/new/manual?review=true' : '/campaigns/new/manual')
    } catch (caught) {
      console.error('Unable to save AI campaign draft', caught)
      toast({ title: 'Draft could not be saved', description: 'Check browser storage and try again.', variant: 'error' })
    }
  }

  const hasDraftContent = Boolean(draft.objective || draft.location.label || draft.headline || draft.text || draft.url)
  const asked = messages.some((m) => m.role === 'user')
  const facts: [string, string][] = [
    ['Objective', draft.objective || ''],
    ['Where', draft.location.label ? `${draft.location.label}${draft.location.radiusKm ? `, ${draft.location.radiusKm} km` : ''}` : ''],
    ['Daily budget', draft.dailyBudget ? `₹${draft.dailyBudget.toLocaleString('en-IN')}` : ''],
    ['Runs for', draft.duration === 'ongoing' ? 'Ongoing' : draft.duration ? `${draft.duration} days` : ''],
    ['Interests', draft.interests.join(', ')],
  ]
  const filled = facts.filter(([, v]) => v).length + (draft.headline ? 1 : 0)
  const total = facts.length + 1

  return (
    <main className={`rl rl--ready rl-launch rl-sub`}>
      <div className="rl-sub__bar">
        <Link href="/campaigns/new" className="rl-sub__back">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to campaign
        </Link>
        <span className="rl-sub__pill">Assistant</span>
      </div>
      <header className="rl-sub__head">
        <h1 className="rl-sub__title">Campaign assistant</h1>
        <p className="rl-launch__lede">Describe your offer, audience and budget. Your draft saves in this browser.</p>
      </header>

      <div className="rl-ai2">
        <section aria-label="Campaign assistant conversation" className="rl-ai2__chat">
          <div className="rl-ai2__top">
            <span className="rl-ai2__av">R</span>
            <span>
              <b>Campaign assistant</b>
              <small>{loading ? 'Writing your draft…' : 'Demo assistant'}</small>
            </span>
          </div>
          <div ref={messageHistoryRef} className="rl-ai2__log" aria-live="polite">
            {messages.map((message) => (
              <p key={message.id} className={`rl-ai2__msg rl-ai2__msg--${message.role === 'user' ? 'me' : 'bot'}`}>
                {message.text}
              </p>
            ))}
            {loading && (
              <p className="rl-ai2__msg rl-ai2__msg--bot rl-ai2__typing" role="status">
                <span />
                <span />
                <span />
                <span className="sr-only">Thinking...</span>
              </p>
            )}
            {!asked && !loading && (
              <div className="rl-ai2__starters">
                {STARTERS.map((t) => (
                  <button key={t} type="button" onClick={() => void sendMessage(t)}>
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
          {quickReplies.length > 0 && (
            <div className="rl-ai2__quick">
              {quickReplies.map((reply) => (
                <button key={reply} type="button" disabled={loading} onClick={() => void sendMessage(reply)}>
                  {reply}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submit} className="rl-ai2__form">
            <label htmlFor="assistant-message" className="sr-only">
              Your campaign details
            </label>
            <input id="assistant-message" value={input} onChange={(event) => setInput(event.target.value)} disabled={loading} placeholder="Write a message..." />
            <button type="submit" disabled={!input.trim() || loading} aria-label="Send message">
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          {error && (
            <div className="rl-ai2__error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => void sendMessage(lastMessage)}>
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Retry
              </button>
            </div>
          )}
        </section>

        <aside className="rl-ai2__draft" aria-label="Your draft so far">
          <div className="rl-ai2__dhead">
            <b>Your draft</b>
            <span className="rl-fig">
              {filled} / {total}
            </span>
          </div>
          <div className="rl-ai2__meter" aria-hidden="true">
            <i style={{ width: `${(filled / total) * 100}%` }} />
          </div>
          <dl className="rl-ai2__facts">
            {facts.map(([k, v]) => (
              <div key={k} className={v ? 'is-set' : ''}>
                <dt>{k}</dt>
                <dd>{v || 'Not set yet'}</dd>
              </div>
            ))}
          </dl>
          <div className="rl-ai2__ad">
            <span className="rl-ai2__adlabel">Ad preview</span>
            <article className="rl-pf__ad rl-ai2__adcard">
              <Art tone="nila" src={draft.imageDataUrl || '/reel/photos/fruit-seller.jpg'} />
              <div className="rl-pf__copy">
                <small>Sponsored</small>
                <b>{draft.headline || 'Your headline appears here'}</b>
                <p>{draft.text || 'The assistant writes the ad text from your answers.'}</p>
                <span className="rl-fmt__cta">{draft.cta || 'Learn more'}</span>
              </div>
            </article>
          </div>
          <div className="rl-ai2__acts">
            <button type="button" onClick={() => continueWithDraft(false)} disabled={!hasDraftContent} className="rl-sub__ghost">
              Edit manually
            </button>
            <button type="button" onClick={() => continueWithDraft(true)} disabled={!hasDraftContent} className="rl-sub__go">
              Review campaign <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </aside>
      </div>
    </main>
  )
}
