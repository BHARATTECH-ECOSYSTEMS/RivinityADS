export const newAd = () => ({ product: '', name: '', brand: '', title: '', copy: '', url: '', image: '' })
export const newGroup = () => ({ name: '', context: '', ads: [newAd()] })
export const blank = () => ({
  name: '',
  type: 'Standard',
  audience: '',
  objective: 'Clicks',
  event: '',
  billing: 'Clicks',
  tracking: '',
  enhance: true,
  period: 'Daily',
  amount: '',
  start: '',
  end: '',
  countries: [] as string[],
  platform: 'All platforms',
  groups: [newGroup()],
})
export type Draft = ReturnType<typeof blank>

import {
  mockAdvertiserCampaigns,
  mockAdvertiserAds,
  mockAdvertiserAdSets,
  type CampaignStatus,
} from '@/data/advertiser'

export type RecordData = { id: string; draft: Draft; status: CampaignStatus; updated: number }
const prefix = 'rivinityads.manager.record.'
const legacy = 'rivinityads.guided.v1'
export const historyKey = 'rivinityads.manager.changes'
export function logChange(action: string, name: string) {
  const history = JSON.parse(localStorage.getItem(historyKey) || '[]')
  localStorage.setItem(historyKey, JSON.stringify([{ action, name, time: Date.now() }, ...history].slice(0, 100)))
}
function sample(id: string): RecordData | undefined {
  const c = mockAdvertiserCampaigns.find((item) => item.id === id)
  if (!c) return
  const groups = mockAdvertiserAdSets
    .filter((g) => g.campaignId === id)
    .map((g) => {
      const ads = mockAdvertiserAds
        .filter((a) => a.parentId === g.id)
        .map((a) => ({
          ...newAd(),
          name: a.name,
          brand: 'RivinityADS',
          title: a.name,
          url: 'https://example.com',
          image: '/reel/photos/fruit-seller.jpg',
          copy: 'Explore this sample offer.',
        }))
      return { ...newGroup(), name: g.name, ads: ads.length ? ads : [newAd()] }
    })
  return {
    id,
    status: c.status,
    updated: Date.parse(c.updatedDate),
    draft: {
      ...blank(),
      name: c.name,
      countries: [c.country],
      amount: c.dailyBudget.replace(/[^0-9.]/g, ''),
      start: c.createdDate,
      platform: id === 'RV-1042' ? 'Web' : 'Android',
      groups: groups.length ? groups : [newGroup()],
    },
  }
}
export function getCampaign(id: string): RecordData | undefined {
  const raw = localStorage.getItem(prefix + id)
  if (raw) return JSON.parse(raw)
  if (id === 'local') {
    const old = localStorage.getItem(legacy)
    if (old) return { id, draft: JSON.parse(old), status: 'Draft', updated: 0 }
  }
  return sample(id)
}
export function persistCampaign(id: string, draft: Draft, status?: CampaignStatus) {
  const previous = getCampaign(id)
  if (!status && JSON.stringify(previous?.draft ?? blank()) === JSON.stringify(draft)) return
  const record: RecordData = { id, draft, status: status || 'Draft', updated: Date.now() }
  localStorage.setItem(prefix + id, JSON.stringify(record))
}
export function allCampaigns() {
  const ids = new Set([
    'local',
    ...mockAdvertiserCampaigns.map((c) => c.id),
    ...Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length)),
  ])
  return Array.from(ids)
    .map(getCampaign)
    .filter(
      (r): r is RecordData =>
        !!r && (Boolean(r.draft.name) || JSON.stringify(r.draft) !== JSON.stringify(blank())),
    )
    .sort((a, b) => b.updated - a.updated)
}

export const metrics = ['Impressions', 'Clicks', 'Spend', 'CTR', 'Avg CPC', 'Avg CPM', 'Conversions'] as const
export type Metric = (typeof metrics)[number]
export type Stats = Record<Metric, number>
export function stats(impressions: number, clicks: number, spend: number, conversions: number): Stats {
  return {
    Impressions: impressions,
    Clicks: clicks,
    Spend: spend,
    CTR: impressions ? (100 * clicks) / impressions : 0,
    'Avg CPC': clicks ? spend / clicks : 0,
    'Avg CPM': impressions ? (spend * 1000) / impressions : 0,
    Conversions: conversions,
  }
}
export function sum(rows: Stats[]) {
  const total = (k: Metric) => rows.reduce((n, row) => n + row[k], 0)
  return stats(total('Impressions'), total('Clicks'), total('Spend'), total('Conversions'))
}
export function format(key: Metric, value: number) {
  if (key === 'CTR') return value.toFixed(2) + '%'
  return (
    (['Spend', 'Avg CPC', 'Avg CPM'].includes(key) ? '₹' : '') +
    value.toLocaleString('en-IN', { maximumFractionDigits: 2 })
  )
}
// Distribute existing sample totals over a repeatable 30-day series. Local drafts never accrue impressions.
export function series(id: string, days: number) {
  const c = mockAdvertiserCampaigns.find((item) => item.id === id)
  const weights = Array.from(
    { length: 30 },
    (_, i) => 10 + ((i * 43 + (Number(id.slice(-1)) % 5) * 9) % 23) + i * 0.65,
  )
  const total = weights.reduce((n, w) => n + w, 0)
  let cumulative = 0
  return weights
    .map((w) => {
      const start = cumulative
      cumulative += w
      const part = (n: number) => Math.round((n * cumulative) / total) - Math.round((n * start) / total)
      return c
        ? stats(
            part(c.impressions),
            part(c.clicks),
            part(Number(c.spent.replace(/[^\d.]/g, '')) * 100) / 100,
            part(c.conversions),
          )
        : stats(0, 0, 0, 0)
    })
    .slice(-days)
}

export function download(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell)
          return '"' + (/^[\s]*[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
