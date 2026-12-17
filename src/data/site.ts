// Copy for the public pages. Built from the existing page text (advertisers,
// publishers and ad-formats routes) and the console data; no claims added.
import { consoleShowcaseContent, PLATFORM_FEE_LABEL } from './landing'

export const advertisersPage = {
  hero: {
    lead: 'Reach buyers in',
    words: ['Delhi.', 'Mumbai.', 'Europe.', 'APAC.'],
    body: 'Plan and manage advertising campaigns with clear controls for your goals: a budget that fits, the cities and regions you choose, and results in one place.',
    primary: { label: 'Launch Campaign', href: '/overview' },
    secondary: { label: 'Create an account', href: '/signup' },
    screen: '/reel/campaigns.jpg',
  },
  track: {
    title: ['Four steps', 'from sign-up to live.'],
    body: 'Scroll through the advertiser flow as it runs in the console.',
    steps: [
      { title: 'Sign up', body: 'Create an advertiser workspace and fund the wallet by card or UPI.', shot: '/reel/finance.jpg', note: 'fund the wallet' },
      { title: 'Create campaign', body: 'Start with AI, a template, or set it up by hand.', shot: '/reel/campaigns_new.jpg', note: 'pick a way to start' },
      { title: 'Set budget and targeting', body: 'Choose a budget, then cities, regions and a radius.', shot: '/console-steps/campaign-posting.svg', note: 'cities and radius' },
      { title: 'Track results', body: 'Impressions, clicks, CTR and spend, per campaign.', shot: '/reel/reports.jpg', note: 'every result, one place' },
    ],
  },
  benefits: [
    {
      title: 'Audience targeting',
      body: 'Set campaign targeting around the audience you want to reach: countries, regions, cities, and a radius around them.',
      kind: 'map',
      chips: ['Delhi', 'Mumbai', '+25 km radius', 'North America', 'Europe', 'APAC'],
    },
    {
      title: 'Budget control',
      body: 'Choose a budget that fits your campaign before it goes live, and watch it spend against the plan.',
      kind: 'budget',
      amount: 50000,
      fee: PLATFORM_FEE_LABEL,
    },
    {
      title: 'Campaign reporting',
      body: 'Review campaign activity and results in one place, then export them as CSV.',
      kind: 'report',
      shot: '/reel/reports.jpg',
    },
  ],
  formats: { title: 'Formats you can buy', link: { label: 'See every format', href: '/ad-formats' } },
  preflight: {
    title: ['Test it', 'before you spend.'],
    body: 'The pre-flight ad tester previews each variant on desktop and phone, and checks size, format, policy and the landing page before you submit.',
    link: { label: 'Open the ad tester', href: '/ad-tester' },
    variants: [
      { id: 'A', brand: 'Nila Botanics', head: 'A brighter routine, made simple', text: 'Meet a lightweight vitamin C serum made for warm, everyday skin care.', cta: 'Shop Now', tone: 'nila' },
      { id: 'B', brand: 'LedgerLeaf', head: 'Get every invoice out on time', text: 'Create, send, and track GST-ready invoices from one simple workspace.', cta: 'Get Started', tone: 'ledger' },
    ],
    checks: ['Size 300x250', 'Format Banner', 'Content policy', 'Landing page loads'],
  },
  cta: {
    top: 'HAVE AN AD?',
    lead: "LET'S",
    words: ['TARGET IT.', 'TEST IT.', 'LAUNCH IT.'],
    body: 'Sign up, fund the wallet and post your first campaign.',
    primary: { label: 'Launch Campaign', href: '/overview' },
    secondary: { label: 'Talk to support', href: '/support' },
  },
}

export const publishersPage = {
  hero: {
    lead: 'Earn from your',
    words: ['website.', 'blog.', 'news pages.'],
    body: 'Get started with ad placements and keep track of your publisher activity. Add your site, paste one tag, and watch the slots fill.',
    primary: { label: 'Add your website', href: '/signup' },
    secondary: { label: 'Open the publisher console', href: '/publisher/placements' },
  },
  steps: {
    title: ['Sign up to paid,', 'in four steps.'],
    items: [
      { title: 'Sign up', body: 'Create a publisher workspace.', shot: '/reel/publisher_earnings.jpg' },
      { title: 'Add website', body: 'Submit your website to set up a publisher account.', shot: '/reel/publisher_placements.jpg' },
      { title: 'Get ad code', body: 'Add ad placements to your pages using the provided ad code.', shot: '/console-steps/publisher-script-studio.svg' },
      { title: 'Get paid', body: 'View your earnings information from your publisher account.', shot: '/reel/publisher_earnings.jpg' },
    ],
  },
  tag: {
    title: ['One line', 'on your page.'],
    body: 'Copy the async script tag, add your placement ID, and place it where the ad should appear. Test the placement before serving live traffic.',
    snippet: consoleShowcaseContent.embedSnippet,
    copy: consoleShowcaseContent.embedCopyLabel,
    copied: consoleShowcaseContent.embedCopiedLabel,
    error: consoleShowcaseContent.embedErrorLabel,
  },
  cta: {
    top: 'HAVE A WEBSITE?',
    lead: "LET'S",
    words: ['FILL IT.', 'TAG IT.', 'EARN.'],
    body: 'Add your website, create placements, and track earnings in the publisher console.',
    primary: { label: 'Add your website', href: '/signup' },
    secondary: { label: 'Talk to support', href: '/support' },
  },
}

export type FormatId = 'banner' | 'native' | 'popunder' | 'push' | 'social'

export const formatsPage = {
  title: ['Every format,', 'shown where it serves.'],
  body: 'Pick a format and see it land on a page, on desktop or on a phone. These are the placements publishers create in the console.',
  formats: [
    { id: 'banner', name: 'Banner', description: 'A display placement shown within page content.', bestFor: 'Brand visibility', where: 'Above or inside content' },
    { id: 'native', name: 'Native', description: 'An ad styled to fit alongside surrounding content.', bestFor: 'Content discovery', where: 'In the content feed' },
    { id: 'popunder', name: 'Popunder', description: 'A page that opens behind the active browser window.', bestFor: 'Landing page visits', where: 'Behind the window' },
    { id: 'push', name: 'Push Notification', description: 'A brief message delivered as a browser notification.', bestFor: 'Timely updates', where: 'Browser notification' },
    { id: 'social', name: 'Social Bar', description: 'An interactive, floating ad placement on a page.', bestFor: 'Engagement', where: 'Floating on the page' },
  ] as { id: FormatId; name: string; description: string; bestFor: string; where: string }[],
  cta: {
    top: 'PICKED A FORMAT?',
    lead: "LET'S",
    words: ['BOOK IT.', 'TEST IT.', 'RUN IT.'],
    body: 'Preview it in the ad tester, then post the campaign.',
    primary: { label: 'Open the ad tester', href: '/ad-tester' },
    secondary: { label: 'Launch Campaign', href: '/overview' },
  },
}

export const authAside = {
  login: { title: ['Welcome back.', 'Your campaigns kept running.'] },
  signup: { title: ['One workspace,', 'two ways to grow.'] },
  forgot: { title: ['Locked out?', 'We will get you back in.'] },
  reset: { title: ['A fresh password,', 'then straight back in.'] },
  points: ['Plan and review campaigns', 'Manage publisher placements', 'Track delivery and earnings'],
  note: 'Authentication and displayed data are simulated; nothing is sent to a server.',
}
