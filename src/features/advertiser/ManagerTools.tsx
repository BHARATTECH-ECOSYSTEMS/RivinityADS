'use client'

import { useState, type ChangeEvent } from 'react'
import { Billing, billingTabs, type BillingTab } from './BillingTools'
import { ConversionTracking } from './TrackingTools'
import { NotificationPrefs, PasswordForm, UserProfile } from './AccountTools'
import { Download, Upload, X } from 'lucide-react'
import { blank, download, historyKey, logChange, persistCampaign, type RecordData } from './managerData'
import { mockCountries } from './locationSuggestions'

const header = ['Campaign name', 'Objective', 'Daily budget', 'Country', 'Ad group', 'Ad name', 'URL']
function parseCsv(text: string) {
  const rows: string[][] = []
  let row: string[] = [],
    value = '',
    quoted = false
  const csv = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n'
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i]
    if (ch === '"') {
      if (quoted && csv[i + 1] === '"') {
        value += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (ch === ',' || ch === '\n')) {
      row.push(value.trim())
      value = ''
      if (ch === '\n') {
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else value += ch
  }
  if (quoted) throw Error('A quoted cell is incomplete.')
  if (rows.shift()?.join('|') !== header.join('|')) throw Error('Use the column headings in the template.')
  if (!rows.length || rows.length > 100) throw Error('Include between 1 and 100 rows.')
  return rows.map((values, index) => {
    const [name, objective, amount, country, group, ad, url] = values
    if (
      values.length !== header.length ||
      !name ||
      !['Clicks', 'Views', 'Conversions'].includes(objective) ||
      !/^\d+(\.\d{1,2})?$/.test(amount) ||
      +amount <= 0 ||
      !mockCountries.includes(country) ||
      (url && !/^https:\/\//i.test(url))
    )
      throw Error('Check the name, objective, budget, country and URL on row ' + (index + 2) + '.')
    const draft = blank()
    Object.assign(draft, { name, objective, amount, countries: [country] })
    draft.groups[0].name = group
    Object.assign(draft.groups[0].ads[0], { name: ad, url })
    return draft
  })
}
export function BulkImport({ onDone }: { onDone: (count: number) => void }) {
  const [drafts, setDrafts] = useState<ReturnType<typeof blank>[]>([])
  const [error, setError] = useState('')
  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    setDrafts([])
    setError('')
    if (!file) return
    try {
      if (file.size > 1000000) throw Error('Use a CSV under 1 MB.')
      setDrafts(parseCsv(await file.text()))
    } catch (e) {
      setError((e as Error).message)
    }
  }
  function apply() {
    let count = 0
    try {
      for (const draft of drafts) {
        persistCampaign(crypto.randomUUID(), draft, 'Draft')
        count++
      }
      logChange('Imported campaigns', count + ' drafts')
      onDone(count)
    } catch {
      setDrafts(drafts.slice(count))
      setError(count + ' saved. Check browser storage before retrying.')
    }
  }
  return (
    <>
      <p>
        Import up to 100 standard campaign drafts. Each row creates one campaign. Complete the creative and
        schedule before review.
      </p>
      <button
        className="am-btn ov-fit"
        onClick={() =>
          download('campaign-template', [
            header,
            ['New store launch', 'Clicks', 500, 'India', 'Local shoppers', 'Opening offer', 'https://example.com'],
          ])
        }
      >
        <Download />
        Download CSV template
      </button>
      <label className="ov-drop">
        <Upload size={18} />
        <span>
          <strong>Choose a CSV file</strong>
          <small>Up to 1 MB, 100 rows</small>
        </span>
        <input aria-label="Campaign CSV" type="file" accept=".csv" onChange={upload} />
      </label>
      {error && <p role="alert">{error}</p>}
      {drafts.length > 0 && (
        <>
          <p>
            {drafts.length} ready ·{' '}
            {drafts
              .slice(0, 3)
              .map((d) => d.name)
              .join(', ')}
          </p>
          <div className="ov-modal-foot">
            <button className="am-btn am-primary" onClick={apply}>
              Import drafts
            </button>
          </div>
        </>
      )}
    </>
  )
}

export type Entry = { name: string; value: string; url?: string }
export function readEntries(key: string): Entry[] {
  try {
    return JSON.parse(localStorage.getItem('rivinityads.tools.' + key) || '[]')
  } catch {
    return []
  }
}
const sections: Record<string, [string, string, string, string[]]> = {
  audiences: ['Create audience', 'Audience name', 'Audience definition', []],
  products: ['Add product', 'Product name', 'Description', []],
  events: ['Test event', 'Event name', 'Event type', ['Purchase', 'Lead', 'Sign up', 'Add to cart', 'Page view']],
  members: ['Add demo member', 'Display name', 'Role', ['Viewer', 'Editor', 'Admin']],
}
function Entries({ kind }: { kind: string }) {
  const [list, save] = useState(() => readEntries(kind))
  const [error, setError] = useState('')
  const [action, label, detail, options] = sections[kind]
  function commit(next: Entry[], message: string) {
    try {
      localStorage.setItem('rivinityads.tools.' + kind, JSON.stringify(next))
      save(next)
      setError('')
      logChange(kind, message)
    } catch {
      setError('Could not save. Check browser storage.')
    }
  }
  return (
    <>
      <section className="ov-set">
        <h2>{action}</h2>
        <p>
          {
            {
              audiences: 'Describe a reusable audience for your campaign targeting.',
              products: 'Save a product to use its title, description and link in the ad editor.',
              events: 'Simulate a conversion locally. Test events do not count toward performance.',
              members: 'Roles are local examples. No invitation is sent or access granted.',
            }[kind]
          }
        </p>
        <form
          className="ov-card ov-form"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            const name = String(data.get('name')).trim(),
              value = String(data.get('value')).trim(),
              url = String(data.get('url') || '')
            if (!name || !value || list.some((row) => row.name === name)) {
              setError('Enter a unique name and complete the details.')
              return
            }
            commit([...list, { name, value, url }], action + ' · ' + name)
            e.currentTarget.reset()
          }}
        >
          <label>
            {label}
            <input name="name" required maxLength={90} />
          </label>
          <label>
            {detail}
            {options.length ? (
              <select name="value">
                {options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ) : (
              <input required name="value" maxLength={260} />
            )}
          </label>
          {kind === 'products' && (
            <label>
              Product URL
              <input type="url" name="url" required pattern="https://.+" placeholder="https://example.com" />
            </label>
          )}
          <button className="am-btn am-primary">{action}</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </section>
      <section className="ov-set">
        <h2>{kind === 'events' ? 'Test activity' : kind === 'members' ? 'Users' : 'Saved ' + kind}</h2>
        {!list.length && <p>No entries yet.</p>}
        {list.map((item, i) => (
          <div className="ov-entry" key={item.name}>
            <strong>{item.name}</strong>
            <span>{item.value}</span>
            {kind === 'events' && <small>Received</small>}
            <button
              aria-label={'Remove ' + item.name}
              onClick={() =>
                commit(
                  list.filter((_, j) => i !== j),
                  'Removed ' + item.name,
                )
              }
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </section>
      {kind === 'events' && <ConversionTracking />}
    </>
  )
}

export function ManagerTools({
  view,
  tab: initialTab,
  account,
  onAccount,
  records,
}: {
  view: string
  tab?: string
  account: string
  onAccount: (name: string) => void
  records: RecordData[]
}) {
  const tab = initialTab || ''
  const [status, notify] = useState('')
  const [logs] = useState<{ action: string; name: string; time: number }[]>(() =>
    JSON.parse(localStorage.getItem(historyKey) || '[]'),
  )
  const [keys, setKeys] = useState(() => readEntries('keys'))
  return (
    <div className={view === 'history' || (view === 'billing' && tab === 'activity') ? 'ov-tools ov-tools--wide' : 'ov-tools'}>
      {sections[view] && <Entries kind={view} />}
      {view === 'settings' && (
        <div className="ov-settings">
          <h2 className="ov-h">General</h2>
          <section className="ov-set">
            <h2>Account details</h2>
            <form
              className="ov-card"
              onSubmit={(e) => {
                e.preventDefault()
                const name = String(new FormData(e.currentTarget).get('name')).trim()
                if (!name) return
                localStorage.setItem('rivinityads.account', name)
                onAccount(name)
                logChange('Renamed account', name)
                notify('Account details saved.')
              }}
            >
              <label className="ov-row">
                <span>
                  <strong>Account name</strong>
                  <small>An internal label for your team in Ads Manager.</small>
                </span>
                <input name="name" required maxLength={48} defaultValue={account} />
              </label>
              <div className="ov-card-foot">
                <button className="am-btn am-primary">Save</button>
              </div>
            </form>
          </section>
          <section className="ov-set">
            <h2>Regional settings</h2>
            <p>Location, currency and time zone are fixed for this demo account.</p>
            <div className="ov-card">
              {[
                ['Account location', 'India'],
                ['Currency', 'INR'],
                ['Time zone', 'Kolkata · India Standard Time (UTC+05:30)'],
              ].map(([label, value]) => (
                <div className="ov-row" key={label}>
                  <strong>{label}</strong>
                  <span>{value}</span>
                </div>
              ))}
            </div>
          </section>
          <UserProfile onNotify={notify} />
          <section className="ov-set">
            <h2>API keys</h2>
            <p>These labels simulate key management. They cannot authenticate requests.</p>
            <div className="ov-card">
              <form
                className="ov-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  const name = String(new FormData(e.currentTarget).get('name')).trim()
                  if (!name) return
                  const next = [...keys, { name, value: 'demo-••••' + crypto.randomUUID().slice(0, 4) }]
                  localStorage.setItem('rivinityads.tools.keys', JSON.stringify(next))
                  setKeys(next)
                  logChange('Created demo key', name)
                  e.currentTarget.reset()
                }}
              >
                <input name="name" required aria-label="Key name" placeholder="Key name" />
                <button className="am-btn">Create new key</button>
              </form>
              {!keys.length && <p className="ov-row">No API keys yet.</p>}
              {keys.map((k, i) => (
                <div className="ov-row" key={k.value}>
                  <strong>{k.name}</strong>
                  <code>{k.value}</code>
                  <button
                    className="ov-link"
                    onClick={() => {
                      const next = keys.filter((_, j) => j !== i)
                      localStorage.setItem('rivinityads.tools.keys', JSON.stringify(next))
                      setKeys(next)
                      logChange('Revoked demo key', k.name)
                    }}
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          </section>
          <PasswordForm onNotify={notify} />
          <NotificationPrefs onNotify={notify} />
        </div>
      )}
      {view === 'users' && <Entries kind="members" />}
      {view === 'billing' && (
        <Billing tab={tab in billingTabs ? (tab as BillingTab) : 'overview'} onNotify={notify} />
      )}
      {view === 'history' && (
        <section>
          <p>Local activity across {records.length} campaigns. The latest 100 actions are retained.</p>
          {logs.length ? (
            <div className="ov-table">
              <table>
                <thead>
                  <tr>
                    <th>Activity</th>
                    <th>Item name</th>
                    <th>User</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry, i) => (
                    <tr key={i}>
                      <td>{entry.action}</td>
                      <td>{entry.name}</td>
                      <td>You</td>
                      <td>{new Date(entry.time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ov-empty">
              <strong>No changes yet</strong>
              <p>Edits to campaigns, billing and settings will show up here.</p>
            </div>
          )}
          {logs.length > 0 && (
            <button
              className="am-btn"
              onClick={() =>
                download('history', [
                  ['Action', 'Item', 'Time'],
                  ...logs.map((l) => [l.action, l.name, new Date(l.time).toISOString()]),
                ])
              }
            >
              Download CSV
            </button>
          )}
        </section>
      )}
      {status && <p role="status">{status}</p>}
    </div>
  )
}
