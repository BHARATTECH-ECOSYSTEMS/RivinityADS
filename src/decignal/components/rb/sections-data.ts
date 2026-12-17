import { advertisersPage, publishersPage, formatsPage } from '@/data/site'
import { reelFaq } from '@/data/reel'
export const CTA = { href: '/overview?view=support' }
export const V3_ABOUT_FAQ = {
  lines: reelFaq.title,
  facts: [
    { k: 'Ticket history', v: 'Saved in this browser' },
    { k: 'Support workspace', v: 'Demo' },
  ],
  items: reelFaq.items.map((f, i) => ({ ...f, tone: ['cobalt', 'tangerine', 'emerald', 'violet', 'pink'][i] })),
  help: { title: 'Another question?', text: 'Include your campaign or placement ID.', link: 'Open support' },
}
export const V3_ABOUT_CLOSE = {
  next: {
    title: 'Before opening a ticket',
    steps: ['Choose a category', 'Describe what happened', 'Include the steps to reproduce it'].map((t) => ({
      t,
    })),
  },
}
export const C = {
  next: {
    lines: ['From site setup', 'to earnings'],
    facts: [
      { k: 'Code', v: 'Async tag' },
      { k: 'Placement', v: 'Unique ID' },
    ],
    email: null,
    ledger: 'Placement setup',
    steps: publishersPage.steps.items.map((item) => ({ t: item.title, detail: item.body })),
  },
}
const a = advertisersPage.hero,
  p = publishersPage.hero
export const pages = {
  advertisers: {
    lines: ['Reach buyers', 'where they are'],
    lede: a.body,
    cta: a.primary,
    quiet: a.secondary,
    links: [
      ['Campaigns', 'Choose a goal', '/campaigns/new'],
      ['Audiences', 'Define who to reach', '/overview?view=audiences'],
      ['Ad Tester', 'Preview your ad', '/ad-tester'],
      ['Reporting', 'Compare results', '/overview'],
    ],
  },
  publishers: {
    lines: ['Earn from', 'your website'],
    lede: p.body,
    cta: p.primary,
    quiet: p.secondary,
    links: [
      ['Sign up', 'Create a workspace', '/signup'],
      ['Websites', 'Add your domain', '/publisher/websites'],
      ['Placements', 'Get the ad code', '/publisher/placements'],
      ['Earnings', 'View your results', '/publisher/earnings'],
    ],
  },
  formats: {
    lines: ['An ad for', 'every placement'],
    lede: 'See where each format appears and check the dimensions before you design your ad.',
    cta: formatsPage.cta.primary,
    quiet: formatsPage.cta.secondary,
    links: [
      ['Banner', '728 × 90', '/ad-tester'],
      ['Display', '300 × 250', '/ad-tester'],
      ['Native', '1200 × 628', '/ad-tester'],
      ['Video', '16:9 landscape', '/ad-tester'],
    ],
  },
  contact: {
    lines: ['How can', 'we help?'],
    lede: 'Get help with campaigns, placements and payments. Support tickets in this demo are saved in your browser.',
    cta: { label: 'Open a ticket', href: CTA.href },
    quiet: { label: 'Account help', href: '/forgot-password' },
    links: [
      ['Advertisers', 'Campaign setup', '/advertisers'],
      ['Publishers', 'Tags and placements', '/publishers'],
      ['Billing', 'Account and payments', '/overview?view=billing'],
      ['Support', 'View your tickets', CTA.href],
    ],
  },
}
