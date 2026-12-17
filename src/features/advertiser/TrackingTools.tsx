'use client'

import { useState } from 'react'
import { Copy } from 'lucide-react'
import { mockConversionEvents, mockPostbackTemplate } from '@/data/advertiser'
import { logChange } from './managerData'

// Preview only: the .example postback address is reserved and receives nothing; no request is ever sent.
export function ConversionTracking() {
  const [postback, setPostback] = useState('')
  const [events, setEvents] = useState<string[]>([])
  const [result, setResult] = useState('')
  const [copied, setCopied] = useState(false)

  return (
    <section>
      <h2>Conversion tracking</h2>
      <p>Generate a postback URL and choose which events to send. This is a local preview; no conversion data is collected or transmitted.</p>

      {postback ? (
        <div className="ov-code">
          <code>{postback}</code>
          <button
            type="button"
            aria-label="Copy postback URL"
            onClick={() => {
              navigator.clipboard?.writeText(postback).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }}
          >
            <Copy size={15} />
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      ) : (
        <div className="am-row">
          <button
            type="button"
            className="am-btn am-primary"
            onClick={() => {
              setPostback(mockPostbackTemplate)
              setResult('')
              logChange('Generated postback URL', 'Demo')
            }}
          >
            Generate postback URL
          </button>
        </div>
      )}

      <fieldset className="ov-choice">
        <legend>Events to track (optional)</legend>
        <div>
          {mockConversionEvents.map((event) => (
            <label key={event}>
              <input
                type="checkbox"
                checked={events.includes(event)}
                onChange={() => {
                  setEvents((list) => (list.includes(event) ? list.filter((v) => v !== event) : [...list, event]))
                  setResult('')
                }}
              />
              <span>{event}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <small>
        {events.length} placeholder event label{events.length === 1 ? '' : 's'} selected. Labels have no configured meaning yet.
      </small>

      <div className="am-row">
        <button
          type="button"
          className="am-btn"
          disabled={!postback}
          title={postback ? undefined : 'Generate a postback URL first'}
          onClick={() =>
            setResult(
              `Local preview complete with ${events.length} event label${events.length === 1 ? '' : 's'}. No request was sent and no conversion was recorded.`,
            )
          }
        >
          Run test
        </button>
      </div>
      {result && <p role="status">{result}</p>}
    </section>
  )
}
