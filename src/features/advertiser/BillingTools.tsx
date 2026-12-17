'use client'

import { useState } from 'react'
import Link from 'next/link'
import { mockDepositAmountOptions, mockPaymentGroups } from '@/data/advertiser'
import { logChange } from './managerData'

// Funding requests are demo records kept in this browser. Nothing is charged or sent to a payment provider.
type FundingRequest = { id: string; amount: number; method: string; time: number }
const fundingKey = 'rivinityads.tools.funding'
const inr = (value: number) => '₹' + value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function readRequests(): FundingRequest[] {
  try {
    const list = JSON.parse(localStorage.getItem(fundingKey) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export const billingTabs = { overview: 'Overview', funds: 'Add funds', activity: 'Activity', documents: 'Documents', settings: 'Settings' } as const
export type BillingTab = keyof typeof billingTabs
const tabHref = (tab: BillingTab) => '/overview?view=billing' + (tab === 'overview' ? '' : '&tab=' + tab)

// Each billing page is its own sidebar entry (Overview, Activity, Documents, Settings), as in the reference.
export function Billing({ tab, onNotify }: { tab: BillingTab; onNotify: (message: string) => void }) {
  const [requests, setRequests] = useState(readRequests)
  const [bill, setBill] = useState(() => localStorage.getItem('rivinityads.bill') || '')

  return (
    <>
      {tab === 'overview' && (
        <div className="ov-billing">
          <section className="ov-band">
            <h2 className="ov-h">Pay as you go</h2>
            <p className="ov-label">Ads credit balance</p>
            <strong className="ov-balance">₹0.00</strong>
            <p>Demo account. No payment method is connected and no charges have been made.</p>
            <div className="am-row">
              <Link className="am-btn am-primary" href={tabHref('funds')}>
                Add funds
              </Link>
            </div>
          </section>
          <section className="ov-band">
            <h3>Last payment</h3>
            <p>No payments recorded</p>
          </section>
        </div>
      )}

      {tab === 'funds' && (
        <AddFunds
          onCreated={(request) => {
            const next = [request, ...requests]
            try {
              localStorage.setItem(fundingKey, JSON.stringify(next))
            } catch {
              onNotify('Could not save the request. Check browser storage.')
              return
            }
            setRequests(next)
            logChange('Funding request', inr(request.amount) + ' via ' + request.method)
          }}
        />
      )}

      {tab === 'activity' && (
        <section>
          <p>Funding requests made in this demo. No payment was taken, so the balance stays at ₹0.00.</p>
          {requests.length ? (
            <div className="ov-table ov-ledger">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="ov-wide">Type</th>
                    <th className="ov-wide">Method</th>
                    <th>Status</th>
                    <th className="ov-number">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td>{new Date(r.time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td className="ov-wide">Funding request</td>
                      <td className="ov-wide">{r.method}</td>
                      <td>Not charged · demo</td>
                      <td className="ov-number">{inr(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ov-empty">
              <strong>No activity yet</strong>
              <p>Funding requests you make in this demo will show up here.</p>
              <Link className="am-btn" href={tabHref('funds')}>
                Add funds
              </Link>
            </div>
          )}
        </section>
      )}

      {tab === 'documents' && (
        <div className="ov-empty">
          <strong>No documents yet</strong>
          <p>This demo account has not been billed, so there are no invoices.</p>
        </div>
      )}

      {tab === 'settings' && (
        <div className="ov-settings">
          <section className="ov-set">
            <h2>Billing profile</h2>
            <form
              className="ov-card"
              onSubmit={(e) => {
                e.preventDefault()
                localStorage.setItem('rivinityads.bill', bill)
                logChange('Saved billing profile', bill)
                onNotify('Billing profile saved locally.')
              }}
            >
              <label className="ov-row">
                <span>
                  <strong>Legal billing name</strong>
                  <small>The person or business invoices would be made out to.</small>
                </span>
                <input required value={bill} onChange={(e) => setBill(e.target.value)} />
              </label>
              <div className="ov-card-foot">
                <button className="am-btn am-primary">Save</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  )
}

function AddFunds({ onCreated }: { onCreated: (request: FundingRequest) => void }) {
  const [method, setMethod] = useState('')
  const [amount, setAmount] = useState('')
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [done, setDone] = useState('')

  const value = Number(amount)
  const errors = {
    method: method ? '' : 'Choose a payment method.',
    amount: value > 0 ? '' : 'Enter an amount greater than zero.',
    email: !email.trim() ? 'Enter an email address.' : emailPattern.test(email) ? '' : 'Enter a valid email address.',
  }
  const show = (key: keyof typeof errors) =>
    touched && errors[key] ? (
      <small className="ov-error" role="alert">
        {errors[key]}
      </small>
    ) : null

  return (
    <form
      className="ov-funds"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setTouched(true)
        if (errors.method || errors.amount || errors.email) return
        onCreated({ id: crypto.randomUUID(), amount: value, method, time: Date.now() })
        setDone(`Demo request for ${inr(value)} via ${method} created. No payment was made.`)
        setAmount('')
        setTouched(false)
      }}
      onChange={() => setDone('')}
    >
      <section>
        <p>This demo does not connect to a payment provider or move money. Deposit limits and fees are set by the platform.</p>
        {mockPaymentGroups.map((group) => (
          <fieldset key={group.title} className="ov-choice">
            <legend>{group.title}</legend>
            <div>
              {group.methods.map((m) => (
                <label key={m}>
                  <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} />
                  <span>{m}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {show('method')}
      </section>

      <section>
        <label>
          Amount (₹)
          <input
            type="number"
            inputMode="decimal"
            min="1"
            step="0.01"
            placeholder="Enter amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={touched && !!errors.amount}
          />
        </label>
        <div className="ov-chips" role="group" aria-label="Quick amounts">
          {mockDepositAmountOptions.map((v) => (
            <button type="button" key={v} aria-pressed={value === v} onClick={() => setAmount(String(v))}>
              ₹{v.toLocaleString('en-IN')}
            </button>
          ))}
        </div>
        {show('amount')}
      </section>

      <section>
        <h2>Invoice details</h2>
        <p>Used for the invoice preview only. Verification status: not verified (demo).</p>
        <label>
          Account type
          <select name="accountType" defaultValue="Individual">
            <option>Individual</option>
            <option>Business</option>
          </select>
        </label>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={touched && !!errors.email}
          />
        </label>
        {show('email')}
        <label>
          Address
          <textarea name="address" rows={3} />
        </label>
        <div className="am-row">
          <button className="am-btn am-primary">Add funds</button>
        </div>
        {done && (
          <p role="status">
            {done}{' '}
            <Link className="ov-link" href={tabHref('activity')}>
              View activity
            </Link>
          </p>
        )}
      </section>
    </form>
  )
}
