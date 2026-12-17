// Copy for the reel-style home page. Every line comes from RivinityADS's own
// data (landing.ts, console screens, public/console-steps); nothing here is a
// customer claim.
import { exchangeArchitectureContent, landingFooter, PLATFORM_FEE_LABEL } from './landing'

export const reelNav = {
  brand: 'RivinityADS',
  links: [
    { label: 'Home', href: '/' },
    { label: 'Advertisers', href: '/advertisers' },
    { label: 'Publishers', href: '/publishers' },
    { label: 'Ad formats', href: '/ad-formats' },
    { label: 'Contact', href: '/contact' },
  ],
  login: { label: 'Log in', href: '/login' },
  cta: { label: 'Launch Campaign', href: '/overview' },
}

export const reelHero = {
  lead: 'From Idea',
  to: 'to',
  words: ['Campaign.', 'Ad.', 'Launch.'],
  body: 'Plan campaigns across global markets, target cities and regions, and track delivery alongside publisher earnings.',
  primary: { label: 'Launch Campaign', href: '/overview' },
  secondary: { label: 'See the consoles', href: '#work' },
  // console screens shown as tilted devices, left to right
  shots: [
    { src: '/reel/traffic-chart.jpg', kind: 'browser' },
    { src: '/reel/admin.jpg', kind: 'laptop' },
    { src: '/reel/m-ad-tester.jpg', kind: 'phone' },
    { src: '/reel/reports.jpg', kind: 'browser' },
    { src: '/reel/m-campaigns.jpg', kind: 'phone' },
    { src: '/reel/campaigns.jpg', kind: 'laptop' },
    { src: '/reel/ad-tester.jpg', kind: 'tablet' },
    { src: '/reel/m-traffic-chart.jpg', kind: 'phone' },
    { src: '/reel/campaigns_new.jpg', kind: 'browser' },
  ] as const,
  stripLabel: 'Formats it serves',
  strip: ['Native 1.91:1', 'Display 300×250', 'Video 16:9', 'Banner', 'Popunder', 'Push', 'Social bar'],
}

export const reelWork = {
  title: ['Real consoles', 'for real campaigns.'],
  aside: 'Advertiser, publisher, and admin tools. Every card opens the live console.',
  asideLink: { label: 'Open the consoles', href: '/overview?view=campaigns' },
  cards: [
    {
      title: 'Advertiser Console',
      sub: 'Campaigns, ad tester, reports',
      year: 'Campaigns',
      tone: 'lime',
      href: '/overview?view=campaigns',
      shots: ['/reel/campaigns.jpg', '/reel/reports.jpg', '/reel/m-ad-tester.jpg'],
    },
    {
      title: 'Publisher Console',
      sub: 'Websites, placements, earnings',
      year: 'Publishers',
      tone: 'lilac',
      href: '/publisher/placements',
      shots: ['/reel/publisher_placements.jpg', '/reel/publisher_earnings.jpg', '/reel/m-publisher_statistics.jpg'],
    },
  ],
}

export const reelStatement = {
  lines: ['One exchange. One process.', 'From idea to campaign.'],
  aside: 'Campaign setup, review, and delivery in one place, for brands and publishers worldwide.',
  link: { label: 'Explore features', href: '#features' },
}

export const reelServices = [
  {
    title: 'Campaign Posting',
    sub: 'Budget, audience, placements',
    body: 'Set a budget, choose audiences by city or region worldwide, and select placements.',
    tags: ['Budget', 'Cities', 'Regions'],
    shot: '/reel/campaigns_new.jpg',
    href: '/campaigns/new',
  },
  {
    title: 'Pre-flight Ad Tester',
    sub: 'Preview, variants, landing page',
    body: 'Preview creative formats and check landing pages before submitting a campaign for review.',
    tags: ['Native', 'Display', 'A/B variant'],
    shot: '/reel/ad-tester.jpg',
    href: '/ad-tester',
  },
  {
    title: 'Admin Approval',
    sub: 'Review queue and checks',
    body: 'Review campaign details and creative checks before approving ads for delivery.',
    tags: ['Review queue', 'Approve', 'Reject'],
    shot: '/reel/admin_campaigns.jpg',
    href: '/admin/campaigns',
  },
  {
    title: 'Live Delivery',
    sub: 'Impressions and eCPM',
    body: 'Track delivery and forecast impressions across publisher inventory in multiple regions.',
    tags: ['Impressions', 'eCPM', 'Regions'],
    shot: '/reel/traffic-chart.jpg',
    href: '/traffic-chart',
  },
  {
    title: 'Publisher Script Studio',
    sub: 'Tag and placements',
    body: 'Prepare a publisher tag and manage placements from the publisher console.',
    tags: ['Async tag', 'Placement ID'],
    shot: '/reel/publisher_placements.jpg',
    href: '/publisher/placements',
    hot: 'One line of script',
  },
  {
    title: 'Reports & Tracking',
    sub: 'Reports and conversions',
    body: 'Compare impressions, clicks, CTR and spend, and track conversions per campaign.',
    tags: ['CTR', 'Spend', 'Export CSV'],
    shot: '/reel/reports.jpg',
    href: '/overview',
  },
  {
    title: 'Wallet & Payouts',
    sub: 'Funds and earnings',
    body: 'Fund your advertiser wallet by card or UPI; publishers see earnings and payouts.',
    tags: ['Add funds', 'Earnings', 'Payouts'],
    shot: '/reel/finance.jpg',
    href: '/overview?view=billing',
  },
]

export const reelBuildLabel = 'Placements we fill'
export const reelBuild = ['Banner', 'Native', 'Popunder', 'Push', 'Social bar', 'Video 16:9']

export const reelSteps = {
  title: ['From idea to campaign,', 'step by step.'],
  body: 'One flow from the first budget to live delivery. Clear steps, no black box.',
  link: { label: 'Post an ad', href: '/campaigns/new' },
  steps: [
    { title: 'Campaign Posting', body: 'Fund, target a city or region, pick placements.', icon: 'bulb', shot: '/console-steps/campaign-posting.svg', note: { t: 'set the budget', x: 3, y: 30, w: 22, h: 15 } },
    { title: 'Pre-flight Tester', body: 'Preview the creative and check the landing page.', icon: 'cursor', shot: '/console-steps/preflight-ad-tester.svg', note: { t: 'all four checks pass', x: 50, y: 58, w: 46, h: 13 } },
    { title: 'Admin Approval', body: 'Details and creative reviewed before delivery.', icon: 'shield', shot: '/console-steps/admin-approval.svg', note: { t: 'approved to serve', x: 65, y: 60, w: 28, h: 26 } },
    { title: 'Publisher Script', body: 'Publishers add one async tag with a placement ID.', icon: 'code', shot: '/console-steps/publisher-script-studio.svg', note: { t: 'one line to paste', x: 4, y: 40, w: 91, h: 29 } },
    { title: 'Ad Slot', body: 'The slot on the page fills with your ad.', icon: 'slot', shot: '/console-steps/ad-slot.jpg.png', note: { t: 'the creative, live', x: 73, y: 2, w: 26, h: 32 } },
    { title: 'Live Delivery', body: 'Track impressions across inventory worldwide.', icon: 'rocket', shot: '/console-steps/live-delivery.svg', note: { t: 'impressions climbing', x: 80, y: 26, w: 18, h: 22 } },
  ],
}

export const reelFounder = {
    hello: 'Hello,',
  name: "I'm Prakhar",
  swap: "I'm building an ad exchange",
  role: 'Founder, RivinityADS',
  body: 'RivinityADS gives advertisers one console to fund, target, test and launch campaigns, and gives publishers verified slots that pay. You talk straight to the founder, from the first campaign to live delivery.',
  primary: { label: 'Launch Campaign', href: '/overview' },
  secondary: { label: 'Become a publisher', href: '/publishers' },
  card: { name: 'Prakhar', role: 'Founder', id: 'RIV-0001' },
  toolsLabel: 'Built with',
}

export const reelVoices = {
  items: [
    {
      role: 'Advertisers',
      quote: 'Set a budget, choose audiences by city or region, test the creative pre-flight, and watch delivery live.',
      meta: 'From the advertiser console',
      shot: '/reel/campaigns.jpg',
      href: '/advertisers',
    },
    {
      role: 'Publishers',
      quote: 'Add one async tag, create placements on your websites, and track earnings and payouts in one place.',
      meta: 'From the publisher console',
      shot: '/reel/publisher_placements.jpg',
      href: '/publishers',
    },
    {
      role: 'Admins',
      quote: 'Review every campaign and creative before it serves, then follow platform revenue and the review queue.',
      meta: 'From the admin console',
      shot: '/reel/admin.jpg',
      href: '/admin',
    },
  ],
  link: 'Open console',
}

export const reelAfter = {
  words: 'Launching is just the beginning. We stay with every campaign after launch, keep delivery live, safe and on budget, and help you grow with reports built for your business.',
  left: {
    eyebrow: 'After launch',
    title: ["We don't disappear", 'after launch.'],
    body: 'Delivery, approvals and wallet checks handled in the same console that launched it.',
    rows: [
      ['Spring promo', 'Live'],
      ['Creative B', 'Approved'],
      ['Daily budget', 'On track'],
      ['dailynews.com slot', 'Serving'],
      ['Landing page', 'Checked'],
    ] as [string, string][],
  },
  right: {
    eyebrow: 'Optional, per campaign',
    title: 'Conversion Tracking',
    body: 'Follow every visit from the ad slot to a conversion. Set it up per campaign.',
    chip: 'New conversion',
  },
  tags: ['Traffic chart', 'Reports', 'Conversion tracking', 'Export CSV'],
}

export const reelFaq = {
  title: ['Questions', 'advertisers ask.'],
  body: 'Still have a question? Open a ticket with support.',
  items: [
    {
      q: 'How does the platform fee work?',
      a: `${PLATFORM_FEE_LABEL} is the platform charge shown for campaigns. Card, wallet, or payment-provider charges may apply separately.`,
    },
    {
      q: 'Can I target audiences outside India?',
      a: 'Yes. Choose available countries, regions, or cities when setting up a campaign. Inventory and targeting options depend on the selected market.',
    },
    {
      q: 'How long does creative approval take?',
      a: 'Creative reviews are targeted for approval in under 15 minutes. Actual review times may vary.',
    },
    {
      q: 'How do publishers add the ad tag?',
      a: 'Copy the async <script> tag, add your placement ID, and place it in the page markup where the ad should appear. Test the placement before serving live traffic.',
    },
    {
      q: 'Can I test an ad before it goes live?',
      a: 'Yes. The pre-flight Ad Tester previews native and display formats, runs A and B variants, and checks the destination URL before you submit.',
    },
  ],
}

export const reelCta = {
  pill: 'Native, display and video',
  top: 'HAVE AN AD?',
  lead: "LET'S",
  words: ['LAUNCH IT.', 'TEST IT.', 'RUN IT.'],
  body: 'Create a campaign in minutes. Test it pre-flight before a rupee is spent.',
  primary: { label: 'Launch Campaign', href: '/overview' },
  secondary: { label: 'Become a publisher', href: '/publishers' },
}

export const reelBrandBand = { left: 'Rivinity', right: 'ADS', subLeft: 'Ad exchange', subRight: 'From idea to campaign' }

export const reelFooter = {
  line: 'RivinityADS is an ad exchange for brands and publishers worldwide.',
    columns: [
    ...landingFooter.columns,
    {
      heading: 'Consoles',
      links: [
        { label: 'Campaigns', href: '/overview?view=campaigns' },
        { label: 'Ad Tester', href: '/ad-tester' },
        { label: 'Publisher', href: '/publisher' },
        { label: 'Support', href: '/support' },
      ],
    },
  ],
  contactLabel: 'Contact',
  contact: { label: 'Open a ticket', href: '/support' },
  copyright: landingFooter.copyright,
  note: 'Questions about a campaign, a placement or a payout go to support.',
}

// Live board: sample rows built from the exchange data in landing.ts
// (example publisher domains and campaigns, not live traffic).
export const reelBoard = {
  title: ['Every slot,', 'as it serves.'],
  body: 'Publisher slots, the campaign each one carries and where it runs. A sample board built from the exchange view in the console.',
  note: 'Sample data',
  cols: ['Slot', 'Format', 'Region', 'Status'],
  slots: exchangeArchitectureContent.publisherSlots.map((p) => p.domain),
  formats: ['Native 1.91:1', 'Display 300x250', 'Video 16:9', 'Banner 728x90'],
  regions: exchangeArchitectureContent.campaigns.map((c) => c.region),
  statuses: ['Serving', 'Approved', 'Review', 'Live'],
  link: { label: 'Open the traffic chart', href: '/traffic-chart' },
}
