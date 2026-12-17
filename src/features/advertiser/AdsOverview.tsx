'use client'

import { ConsoleRoleProvider } from '@/components/shared/ConsoleRoleContext'
import { ToastProvider } from '@/components/shared/Toast'
import { SupportTickets } from '@/components/shared/SupportTickets'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useRef } from 'react'
import {
  ArrowUpDown,
  BarChart3,
  Calendar,
  ChevronRight,
  CircleHelp,
  Columns3,
  CreditCard,
  Download,
  History,
  ChevronDown,
  Layers,
  ListChecks,
  LayoutGrid,
  Megaphone,
  PanelTop,
  Plus,
  Search,
  Sparkles,
  X,
  SlidersHorizontal,
  Copy,
  Pause,
  Play,
  Pencil,
  Upload,
} from 'lucide-react'
import {
  allCampaigns,
  download,
  format,
  logChange,
  metrics,
  newAd,
  newGroup,
  persistCampaign,
  series,
  stats,
  sum,
  type Metric,
  type RecordData,
  type Stats,
} from './managerData'
import { ManagerTools, BulkImport } from './ManagerTools'
import { ConsoleShell } from '@/layout/ConsoleShell'
import { NeedsYou } from './NeedsYou'
import { PerformanceChart, dateLabel } from './PerformanceChart'

// Views this page can show, with the name used for exported files. The sidebar itself lives in ConsoleShell.
const navigation = [
  ['overview', 'Overview'],
  ['campaigns', 'Campaigns'],
  ['groups', 'Ad groups'],
  ['ads', 'Ads'],
  ['products', 'Product feeds'],
  ['audiences', 'Audiences'],
  ['events', 'Conversions'],
  ['billing', 'Billing'],
  ['settings', 'Settings'],
  ['users', 'Users'],
  ['history', 'Change history'],
] as const
const defaultColumns: Metric[] = ['Impressions', 'Clicks', 'CTR', 'Spend', 'Conversions']

type Row = {
  campaign: RecordData
  name: string
  parent: string
  gi: number
  ai: number
  key: string
  values: Stats
  daily: Stats[]
}
function rowsFor(c: RecordData, view: string, days: number): Row[] {
  const daily = series(c.id, days)
  const base = {
    campaign: c,
    key: c.id,
    name: c.draft.name || 'Untitled campaign',
    gi: 0,
    ai: 0,
    parent: '',
    daily,
    values: sum(daily),
  }
  if (view !== 'groups' && view !== 'ads') return [base]
  // Split sample activity by creative so parent and child totals reconcile.
  const count = c.draft.groups.reduce((n, g) => n + g.ads.length, 0)
  let cursor = 0
  return c.draft.groups.flatMap((g, gi) => {
    const ads = g.ads.map((a, ai) => {
      const index = cursor++
      const share = (n: number) => Math.round((n * (index + 1)) / count) - Math.round((n * index) / count)
      const activity = daily.map((d) =>
        stats(share(d.Impressions), share(d.Clicks), share(d.Spend * 100) / 100, share(d.Conversions)),
      )
      return {
        ...base,
        gi,
        ai,
        key: c.id + '-' + gi + '-' + ai,
        name: a.name || 'Untitled ad',
        parent: g.name || 'Untitled group',
        daily: activity,
        values: sum(activity),
      }
    })
    return view === 'ads'
      ? ads
      : [
          {
            ...base,
            gi,
            key: c.id + '-' + gi,
            name: g.name || 'Untitled group',
            parent: base.name,
            daily: daily.map((_, i) => sum(ads.map((a) => a.daily[i]))),
            values: sum(ads.map((a) => a.values)),
          },
        ]
  })
}
/** One thin bar per day, like a run history: a quick read of delivery without opening the chart. */
function DailyBars({ values }: { values: number[] }) {
  const max = Math.max(...values)
  if (!max) return <span className="ov-bars is-empty" aria-label="No delivery in this range" />
  return (
    <span className="ov-bars" role="img" aria-label={'Daily impressions, peak ' + max.toLocaleString('en-IN')}>
      {values.map((v, i) => (
        <i key={i} style={{ height: Math.max(12, (v / max) * 100) + '%' }} data-zero={v === 0 || undefined} />
      ))}
    </span>
  )
}

function budgetLabel(c: RecordData) {
  const amount = c.draft.amount
  return amount ? '₹' + Number(amount).toLocaleString('en-IN') + (c.draft.period === 'Daily' ? ' / day' : ' total') : '—'
}

// The sidebar entry a view belongs to: ad groups and ads sit under Campaigns, billing tabs have their own entries.
function shellPath(view: string, tab?: string) {
  if (view === 'overview') return '/overview'
  if (view === 'groups' || view === 'ads') return '/overview?view=campaigns'
  if (view === 'billing' && tab && ['activity', 'documents', 'settings'].includes(tab)) return '/overview?view=billing&tab=' + tab
  return '/overview?view=' + view
}

export function AdsOverview({ view, tab }: { view: string; tab?: string }) {
  if (view === 'support' || view === 'console') {
    return <Workspace key={view} view={view} title={view === 'support' ? 'Support' : 'Advertiser console'} />
  }
  const current = navigation.find((n) => n[0] === view) || navigation[0]
  return <Workspace key={current[0]} view={current[0]} title={current[1]} tab={tab} />
}

function Workspace({ view, title, tab }: { view: string; title: string; tab?: string }) {
  const router = useRouter()
  const [records, setRecords] = useState<RecordData[]>([])
  const [ready, setReady] = useState(false)
  const [notice, message] = useState('')
  const [days, range] = useState(7)
  const [search, query] = useState('')
  const [status, filter] = useState('All statuses')
  const [parent, scope] = useState('')
  const [segment, breakdown] = useState('')
  const [columns, choose] = useState(defaultColumns)
  const [selected, select] = useState<string[]>([])
  const [sort, order] = useState({ key: '', direction: 1 })
  const [chart, showChart] = useState(view === 'overview')
  // Campaigns can be read as a table or as a board grouped by status (carried over from the old campaign manager).
  const [board, setBoard] = useState(false)
  const [modal, open] = useState('')
  const [campaign, target] = useState('')
  const [group, chooseGroup] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const [account, setAccount] = useState('RivinityADS')
  const report = ['overview', 'campaigns', 'groups', 'ads', 'console'].includes(view)
  const level = view === 'groups' ? 1 : view === 'ads' ? 2 : 0
  const name = level === 1 ? 'Ad group' : level === 2 ? 'Ad' : 'Campaign'
  const reload = () => setRecords(allCampaigns())
  useEffect(() => {
    const load = () => {
      try {
        reload()
        const prefs = JSON.parse(localStorage.getItem('rivinityads.columns') || 'null')
        if (Array.isArray(prefs) && prefs.length) choose(metrics.filter((m) => prefs.includes(m)))
        setAccount(localStorage.getItem('rivinityads.account') || 'RivinityADS')
      } catch {
        message('Browser storage is unavailable.')
      }
      setReady(true)
    }
    const timer = setTimeout(load, 0)
    window.addEventListener('pageshow', load)
    window.addEventListener('storage', load)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pageshow', load)
      window.removeEventListener('storage', load)
    }
  }, [])
  function pop(which: string) {
    target(records[0]?.id || '')
    chooseGroup(0)
    open(which)
    dialog.current?.showModal()
  }
  function close() {
    dialog.current?.close()
    open('')
  }
  const candidates = records.filter(
    (r) => (!parent || r.id === parent) && (status === 'All statuses' || status === r.status),
  )
  const rows = candidates
    .flatMap((c) => rowsFor(c, view, days))
    .filter((row) =>
      [row.name, row.parent, row.campaign.id].join(' ').toLowerCase().includes(search.toLowerCase()),
    )
  if (sort.key)
    rows.sort(
      (a, b) =>
        sort.direction *
        (sort.key === 'Name'
          ? a.name.localeCompare(b.name)
          : a.values[sort.key as Metric] - b.values[sort.key as Metric]),
    )
  const checked = rows.filter((r) => selected.includes(r.key))
  const output = checked.length ? checked : rows
  const total = sum(rows.map((r) => r.values))
  const daily = Array.from({ length: days }, (_, i) => sum(output.map((r) => r.daily[i])))
  const selectedCampaign = records.find((c) => c.id === campaign)
  function create(kind: string) {
    if (kind === 'Campaign') {
      router.push('/campaigns/new?id=' + crypto.randomUUID())
      return
    }
    if (kind === 'Upload bulk') {
      pop(kind)
      return
    }
    if (!selectedCampaign) return
    const draft = structuredClone(selectedCampaign.draft)
    const gi = kind === 'Ad group' ? draft.groups.length : group
    if (kind === 'Ad group') draft.groups.push(newGroup())
    else draft.groups[gi].ads.push(newAd())
    try {
      persistCampaign(campaign, draft)
      logChange('Added ' + kind.toLowerCase(), draft.name)
      router.push(
        `/campaigns/new?id=${campaign}&step=${kind === 'Ad group' ? 1 : 2}&group=${gi}&ad=${draft.groups[gi].ads.length - 1}`,
      )
    } catch {
      message('Could not save the new draft. Check browser storage.')
      close()
    }
  }
  function action(action: string, list: Row[]) {
    try {
      for (const { campaign: c } of list) {
        if (action === 'Duplicate')
          persistCampaign(crypto.randomUUID(), { ...c.draft, name: c.draft.name + ' (copy)' }, 'Draft')
        else persistCampaign(c.id, c.draft, action === 'Pause' ? 'Paused' : 'Active')
        logChange(action, c.draft.name)
      }
      message(action === 'Duplicate' ? 'Saved a copy as a draft.' : 'Campaign status updated.')
      select([])
      reload()
    } catch {
      message('Unable to save changes. Check available browser storage.')
    }
  }
  function edit(r: Row) {
    router.push(`/campaigns/new?id=${r.campaign.id}&step=${level}&group=${r.gi}&ad=${r.ai}`)
  }
  function segmentValue(r: Row) {
    if (segment === 'Country') return r.campaign.draft.countries.join(', ') || '—'
    const platform = r.campaign.draft.platform
    return segment === 'Platform'
      ? platform
      : platform === 'All platforms'
        ? 'All devices'
        : platform === 'Web'
          ? 'Web browser'
          : 'Mobile app'
  }
  function exportReport() {
    download(title + '-' + days + 'd', [
      [name, 'Status', 'Campaign ID', ...(level ? ['Parent'] : []), ...(segment ? [segment] : []), ...columns],
      ...output.map((r) => [
        r.name,
        r.campaign.status,
        r.campaign.id,
        ...(level ? [r.parent] : []),
        ...(segment ? [segmentValue(r)] : []),
        ...columns.map((k) => Number(r.values[k].toFixed(2))),
      ]),
    ])
  }
  return (
    <ConsoleShell
      role="advertiser"
      current={shellPath(view, tab)}
      title={view === 'billing' && tab === 'funds' ? 'Add funds' : view === 'support' ? 'Help and support' : undefined}
      account={account}
      actions={
        ['overview', 'campaigns', 'groups', 'ads', 'events', 'console'].includes(view) && (
          <button className="am-btn am-primary" onClick={() => pop('Create')}>
            <Plus size={16} />
            Create
            <ChevronDown size={15} />
          </button>
        )
      }
    >
        {report && (
          <div className="ov-title">
            {level > 0 || view === 'campaigns' ? (
              <nav className="ov-subtabs" aria-label="Campaign levels">
                {(['campaigns', 'groups', 'ads'] as const).map((v, i) => (
                  <Link key={v} href={'/overview?view=' + v} aria-current={v === view ? 'page' : undefined}>
                    {['Campaigns', 'Ad groups', 'Ads'][i]}
                  </Link>
                ))}
              </nav>
            ) : (
              <h2>{view === 'console' ? 'Account summary' : 'Performance'}</h2>
            )}
            <label>
              <Calendar size={16} />
              <select aria-label="Date range" value={days} onChange={(e) => range(+e.target.value)}>
                {[7, 14, 30].map((d) => (
                  <option key={d} value={d}>
                    Last {d} days
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {notice && (
          <div className="ov-notice" role="status">
            {notice}
            <button aria-label="Dismiss" onClick={() => message('')}>
              <X size={16} />
            </button>
          </div>
        )}
        {!ready ? (
          <p>Loading workspace…</p>
        ) : view === 'support' ? (
          <div className="ov-support">
            <ToastProvider>
              <ConsoleRoleProvider role="advertiser">
                <SupportTickets embedded />
              </ConsoleRoleProvider>
            </ToastProvider>
          </div>
        ) : report ? (
          <>
            {view === 'console' && (
              <section className="ov-hub" aria-label="Account summary">
                <div className="ov-metrics">
                  {(['Active', 'Pending', 'Draft', 'Paused'] as const).map((state) => (
                    <button
                      key={state}
                      aria-pressed={status === state}
                      onClick={() => {
                        filter(status === state ? 'All statuses' : state)
                        select([])
                        query('')
                      }}
                    >
                      <span>{state}</span>
                      <strong>{records.filter((c) => c.status === state).length}</strong>
                    </button>
                  ))}
                </div>
                <div className="ov-shortcuts">
                  <Link href="/overview">
                    <BarChart3 />
                    Performance
                  </Link>
                  <Link href="/overview?view=billing">
                    <CreditCard />
                    Billing
                  </Link>
                  <Link href="/overview?view=history">
                    <History />
                    Change history
                  </Link>
                  <Link href="/overview?view=support">
                    <CircleHelp />
                    Support
                  </Link>
                </div>
              </section>
            )}
            {chart &&
              (view === 'overview' ? (
                <div className="ov-perf">
                  <PerformanceChart key={days} daily={daily} />
                  <NeedsYou records={records} />
                </div>
              ) : (
                <PerformanceChart key={days} daily={daily} />
              ))}
            {(view === 'overview' || view === 'console') && (
              <div className="ov-summary">
                <h2>Campaigns</h2>
                <Link href="/overview?view=campaigns">
                  View all <ChevronRight size={15} />
                </Link>
              </div>
            )}
            <div className="ov-toolbar">
              <label className="ov-query">
                <Search size={16} />
                <input
                  type="search"
                  aria-label="Search"
                  placeholder={'Search ' + name.toLowerCase() + 's'}
                  value={search}
                  onChange={(e) => query(e.target.value)}
                />
              </label>
              <select aria-label="Filter status" value={status} onChange={(e) => filter(e.target.value)}>
                {['All statuses', 'Active', 'Paused', 'Pending', 'Draft'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {level > 0 && (
                <select aria-label="Filter campaign" value={parent} onChange={(e) => scope(e.target.value)}>
                  <option value="">All campaigns</option>
                  {records.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.draft.name || 'Untitled campaign'}
                    </option>
                  ))}
                </select>
              )}
              <span className="ov-space" />
              <label>
                <SlidersHorizontal size={15} />
                <select aria-label="Segment" value={segment} onChange={(e) => breakdown(e.target.value)}>
                  <option value="">Segment</option>
                  <option>Country</option>
                  <option>Platform</option>
                  <option>Device</option>
                </select>
              </label>
              <button onClick={() => pop('Edit columns')}>
                <Columns3 />
                Edit columns
              </button>
              {view === 'campaigns' && (
                <button aria-label="Board view" title="Board view" aria-pressed={board} onClick={() => setBoard(!board)}>
                  <LayoutGrid />
                </button>
              )}
              <button
                aria-label="View insights"
                title="View insights"
                aria-pressed={chart}
                onClick={() => showChart(!chart)}
              >
                <BarChart3 />
              </button>
              <button disabled={!output.length} aria-label="Export CSV" title="Export CSV" onClick={exportReport}>
                <Download />
              </button>
            </div>
            {checked.length > 0 && (
              <div className="ov-bulk">
                {checked.length} selected
                {!level && (
                  <>
                    <button onClick={() => action('Duplicate', checked)}>
                      <Copy />
                      Duplicate
                    </button>
                    {checked.every((r) => r.campaign.status === 'Active') && (
                      <button onClick={() => action('Pause', checked)}>
                        <Pause />
                        Pause
                      </button>
                    )}
                    {checked.every((r) => r.campaign.status === 'Paused') && (
                      <button onClick={() => action('Resume', checked)}>
                        <Play />
                        Resume
                      </button>
                    )}
                  </>
                )}
                <button onClick={() => select([])}>Clear</button>
              </div>
            )}
            {board && view === 'campaigns' ? (
              <div className="ov-board">
                {(['Active', 'Pending', 'Paused', 'Draft'] as const).map((state) => {
                  const list = rows.filter((r) => r.campaign.status === state)
                  return (
                    <section key={state} aria-label={state + ' campaigns'}>
                      <h3>
                        <span className="ov-status" data-status={state}>
                          {state}
                        </span>
                        <small>{list.length}</small>
                      </h3>
                      {list.map((r) => (
                        <button key={r.key} className="ov-board-card" onClick={() => edit(r)}>
                          <strong>{r.name}</strong>
                          <span>{budgetLabel(r.campaign)}</span>
                          <dl>
                            <div>
                              <dt>Spend</dt>
                              <dd>{format('Spend', r.values.Spend)}</dd>
                            </div>
                            <div>
                              <dt>Impressions</dt>
                              <dd>{format('Impressions', r.values.Impressions)}</dd>
                            </div>
                          </dl>
                        </button>
                      ))}
                      {!list.length && <p>No campaigns</p>}
                    </section>
                  )
                })}
              </div>
            ) : (
            <div className="ov-table">
              <table>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Select all"
                        checked={!!rows.length && checked.length === rows.length}
                        onChange={(e) => select(e.target.checked ? rows.map((r) => r.key) : [])}
                      />
                    </th>
                    {[
                      'Name',
                      'Daily impressions',
                      'Status',
                      ...(level ? ['Parent'] : ['Budget']),
                      ...(segment ? [segment] : []),
                      ...columns,
                    ].map((k) => (
                      <th
                        key={k}
                        className={metrics.some((m) => m === k) ? 'ov-number' : undefined}
                        aria-sort={
                          sort.key === k ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined
                        }
                      >
                        {k === 'Name' || metrics.some((m) => m === k) ? (
                          <button
                            onClick={() => order({ key: k, direction: sort.key === k ? -sort.direction : 1 })}
                          >
                            {k === 'Name' ? name : k}
                            <ArrowUpDown size={12} />
                          </button>
                        ) : (
                          k
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} data-selected={selected.includes(r.key)}>
                      <td className="ov-cell-check">
                        <input
                          type="checkbox"
                          aria-label={'Select ' + r.name}
                          checked={selected.includes(r.key)}
                          onChange={(e) =>
                            select(e.target.checked ? [...selected, r.key] : selected.filter((k) => k !== r.key))
                          }
                        />
                      </td>
                      <td className="ov-cell-name">
                        <button className="ov-name" title={r.name} onClick={() => edit(r)}>
                          {r.name}
                          <Pencil size={13} />
                        </button>
                      </td>
                      <td className="ov-cell-bars">
                        <DailyBars values={r.daily.map((d) => d.Impressions)} />
                      </td>
                      <td className="ov-cell-status">
                        <span className="ov-status" data-status={r.campaign.status}>
                          {r.campaign.status}
                        </span>
                      </td>
                      <td data-label={level ? 'Campaign' : 'Budget'}>
                        {level
                          ? r.parent
                          : budgetLabel(r.campaign)}
                      </td>
                      {segment && <td data-label={segment}>{segmentValue(r)}</td>}
                      {columns.map((k) => (
                        <td className="ov-number" key={k} data-label={k}>
                          {format(k, r.values[k])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td />
                    <td colSpan={segment ? 5 : 4}>Total · {rows.length}</td>
                    {columns.map((k) => (
                      <td className="ov-number" key={k}>
                        {format(k, total[k])}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
              {!rows.length && <p>No matches. Try another name or status.</p>}
            </div>
            )}
            <p className="ov-caption">
              Sample performance · {dateLabel(days - 1)} – {dateLabel(0)} · INR
              {level ? ' · Status reflects the parent campaign.' : ''}
            </p>
          </>
        ) : (
          <ManagerTools view={view} tab={tab} account={account} onAccount={setAccount} records={records} />
        )}
      <dialog ref={dialog} className="am-modal ov-modal" aria-label={modal} onClose={() => open('')}>
        <div className="am-row ov-modal-head">
          <h2>{modal}</h2>
          <button aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {modal === 'Create' && (
          <>
            <button onClick={() => create('Campaign')}>
              <Megaphone />
              Create campaign
            </button>
            <button onClick={() => pop('Ad group')}>
              <Layers />
              Create ad group
            </button>
            <button onClick={() => pop('Ad')}>
              <PanelTop />
              Create ad
            </button>
            <button onClick={() => pop('Upload bulk')}>
              <Upload />
              Upload bulk
            </button>
            <hr />
            <Link href="/campaigns/new/ai">
              <Sparkles />
              Campaign assistant
            </Link>
            <Link href="/campaigns/new/manual">
              <ListChecks />
              Manual setup
            </Link>
            <Link href="/campaigns/new/advanced">
              <SlidersHorizontal />
              Advanced setup
            </Link>
          </>
        )}
        {['Ad group', 'Ad'].includes(modal) && (
          <>
            <label>
              Campaign
              <select
                value={campaign}
                onChange={(e) => {
                  target(e.target.value)
                  chooseGroup(0)
                }}
              >
                {records.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.draft.name || 'Untitled campaign'}
                  </option>
                ))}
              </select>
            </label>
            {modal === 'Ad' && (
              <label>
                Ad group
                <select value={group} onChange={(e) => chooseGroup(+e.target.value)}>
                  {selectedCampaign?.draft.groups.map((g, i) => (
                    <option key={i} value={i}>
                      {g.name || 'Untitled group'}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p>Adding to a campaign returns it to draft until you submit it again.</p>
            <div className="ov-modal-foot">
              <button className="am-btn" onClick={close}>
                Cancel
              </button>
              <button disabled={!selectedCampaign} className="am-btn am-primary" onClick={() => create(modal)}>
                Continue
              </button>
            </div>
          </>
        )}
        {modal === 'Edit columns' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              const next = metrics.filter((m) => form.has(m))
              if (next.length) {
                choose(next)
                localStorage.setItem('rivinityads.columns', JSON.stringify(next))
                close()
              }
            }}
          >
            {metrics.map((m) => (
              <label key={m} className="ov-check-row">
                <input type="checkbox" name={m} defaultChecked={columns.includes(m)} />
                {m}
              </label>
            ))}
            <div className="ov-modal-foot">
              <button type="button" className="am-btn" onClick={close}>
                Cancel
              </button>
              <button className="am-btn am-primary">Save changes</button>
            </div>
          </form>
        )}
        {modal === 'Upload bulk' && (
          <BulkImport
            onDone={(n) => {
              reload()
              message(n + ' campaign drafts imported.')
              close()
            }}
          />
        )}
      </dialog>
    </ConsoleShell>
  )
}
