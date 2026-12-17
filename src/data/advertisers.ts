/**
 * Content for the public Advertisers page sections in src/components/site/adv.
 * Every example is illustrative. Its figures reuse the console's own sample
 * campaign (src/data/advertiser.ts: 58,240 impressions, 432 clicks, 0.74% CTR,
 * 18 conversions at ₹72.00, CPM ₹22.25), so the page and the console agree.
 */

export type AdvTone = 'green' | 'lilac' | 'coral' | 'olive'
type Link = { label: string; href: string }

/** The drawn campaign card in the page hero (replaces the console screenshot). */
export const advHeroCard = {
  name: 'Store opening',
  status: 'Live',
  cities: ['Delhi', 'Mumbai'],
  radius: '25 km radius',
  budget: '₹50,000',
  stats: [
    { label: 'Impressions', value: '58,240' },
    { label: 'Clicks', value: '432' },
    { label: 'CTR', value: '0.74%' },
  ],
  note: 'Illustrative campaign',
}

/** Section 1: stacking cards, one per kind of advertiser. */
export const advStack = {
  eyebrow: 'Who advertises here',
  title: ['Built around the campaign', 'you want to run'],
  body: 'Campaigns here start from a goal: a city to reach, a product to show or sign-ups to earn. The console works the same way for each one.',
  examplesLabel: 'Example campaigns',
  cards: [
    {
      tone: 'green' as AdvTone,
      tags: 'Targeting · Budget',
      title: 'Local businesses',
      body: 'For shops, clinics, restaurants and services that need buyers nearby. Pick the city, set a radius and keep the spend inside it.',
      examples: ['Store opening', 'Weekend offer', 'New branch'],
      link: { label: 'Plan a city campaign', href: '/overview' } as Link,
      diagram: { kind: 'radius' as const, labels: ['Delhi', '+25 km radius', 'Budget ₹50,000'] },
    },
    {
      tone: 'lilac' as AdvTone,
      tags: 'Creative · Pre-flight',
      title: 'Online brands',
      body: 'For D2C and e-commerce teams running native and display ads, with every creative tested before it spends.',
      examples: ['Product launch', 'Seasonal sale', 'New collection'],
      link: { label: 'Open the ad tester', href: '/ad-tester' } as Link,
      diagram: { kind: 'variants' as const, labels: ['Variant A', 'Variant B', '4 checks', 'Ready'] },
    },
    {
      tone: 'coral' as AdvTone,
      tags: 'Formats · Conversions',
      title: 'Apps and SaaS',
      body: 'For product teams that want sign-ups. Run push and social bar formats, and see conversions next to the clicks that earned them.',
      examples: ['App install', 'Free trial', 'Feature launch'],
      link: { label: 'See the formats', href: '/ad-formats' } as Link,
      diagram: { kind: 'funnel' as const, labels: ['Push', 'Click', 'Sign-up'] },
    },
    {
      tone: 'olive' as AdvTone,
      tags: 'Reporting · Wallet',
      title: 'Agencies and media buyers',
      body: 'For teams running several campaigns at once: one wallet, results for each campaign and CSV exports to share.',
      examples: ['Multi-city plan', 'Client reporting', 'Monthly budget'],
      link: { label: 'Launch Campaign', href: '/overview' } as Link,
      diagram: { kind: 'reports' as const, labels: ['Campaign 1', 'Campaign 2', 'Campaign 3', 'CSV'] },
    },
  ],
  foot: { text: 'Running something else? Tell us about the campaign.', link: { label: 'Talk to us', href: '/contact' } as Link },
}

/** Section 2: three example campaigns behind tabs. Grid squares are pre-flight checks (variants × 4). */
export const advExamples = {
  eyebrow: 'Illustrative examples',
  title: ['See a campaign', 'before it runs'],
  body: 'Three different campaigns, with the setup and the next step visible.',
  rowLabels: ['Brief', 'Setup', 'Pre-flight', 'Next step'],
  tabs: [
    {
      id: 'city',
      tone: 'green' as AdvTone,
      tab: 'City launch',
      title: ['A store opening becomes', 'a two-city campaign'],
      rows: [
        'A retailer opens in Delhi and Mumbai and wants nearby buyers to know in the first two weeks.',
        'Two cities, a 25 km radius around each, native and display formats and a ₹50,000 budget.',
        'Three variants are tested. Two pass every check; one needs a new image size and a working landing page.',
        'The advertiser submits the two ready variants. After approval, delivery starts and results appear in reports.',
      ],
      grid: {
        total: 12,
        states: [
          { kind: 'full' as const, count: 10, label: 'Checks passed' },
          { kind: 'soft' as const, count: 1, label: 'Fix size' },
          { kind: 'open' as const, count: 1, label: 'Check landing page' },
        ],
        result: '2 of 3 variants ready to submit',
      },
      link: { label: 'Open the ad tester', href: '/ad-tester' } as Link,
    },
    {
      id: 'product',
      tone: 'lilac' as AdvTone,
      tab: 'Product ad',
      title: ['A new serum becomes', 'a tested native ad'],
      rows: [
        'A skincare brand launches a vitamin C serum and wants it seen in three regions.',
        'One native 1.91:1 creative and one 300×250 display creative, targeted by country and region.',
        'The native ad passes all four checks. The display ad fails size until its image is resized.',
        'The advertiser fixes the image, runs the test again and submits both for approval.',
      ],
      grid: {
        total: 8,
        states: [
          { kind: 'full' as const, count: 7, label: 'Checks passed' },
          { kind: 'soft' as const, count: 1, label: 'Fix size' },
        ],
        result: '1 of 2 variants ready to submit',
      },
      link: { label: 'Open the ad tester', href: '/ad-tester' } as Link,
    },
    {
      id: 'app',
      tone: 'coral' as AdvTone,
      tab: 'App sign-ups',
      title: ['A free trial becomes', 'a push campaign'],
      rows: [
        'An invoicing app wants small businesses to start a free trial.',
        'Push and social bar formats, three cities, with conversions counted for the campaign.',
        'Both formats pass size, format and content policy, and the landing page loads.',
        'After approval the campaign runs, and sign-ups show next to clicks in reports.',
      ],
      grid: {
        total: 8,
        states: [{ kind: 'full' as const, count: 8, label: 'Checks passed' }],
        result: '2 of 2 variants ready to submit',
      },
      link: { label: 'Open the ad tester', href: '/ad-tester' } as Link,
    },
  ],
}

/** Section 3: the pinned dial. One campaign walks round seven nodes, then lands in a draft table. */
export const advDial = {
  eyebrow: 'Illustrative campaign',
  title: ['One campaign,', 'seven steps to live'],
  ref: 'Illustrative example · Store opening',
  body: 'A retailer plans a store opening in two cities. The campaign has to clear targeting, budget and pre-flight before it reaches approval.',
  steps: [
    { key: 'brief', tone: 'green' as AdvTone, node: 'Brief', stage: 'Input', title: 'Brief', line: 'A store opening in Delhi and Mumbai, running for two weeks', center: ['Store opening', '2 cities'] },
    { key: 'creative', tone: 'lilac' as AdvTone, node: 'Creative', stage: 'Input', title: 'Creative', line: 'Two variants of one ad, native and display', center: ['Variant A', 'Variant B'] },
    { key: 'targeting', tone: 'olive' as AdvTone, node: 'Targeting', stage: 'Setup', title: 'Targeting', line: 'Two cities, with a 25 km radius around each', center: ['Delhi', '25 km'] },
    { key: 'budget', tone: 'coral' as AdvTone, node: 'Budget', stage: 'Setup', title: 'Budget', line: '₹50,000, set before the campaign goes live', center: ['Budget', '₹50,000'] },
    { key: 'preflight', tone: 'lilac' as AdvTone, node: 'Pre-flight', stage: 'Check', title: 'Pre-flight', line: 'Size, format, policy and landing page, checked for each variant', center: ['4 checks', 'Per variant'] },
    { key: 'approval', tone: 'coral' as AdvTone, node: 'Approval', stage: 'Next step', title: 'Approval', line: 'The campaign waits for an admin to approve it', center: ['Admin', 'Approval'] },
    { key: 'live', tone: 'green' as AdvTone, node: 'Live', stage: 'Result', title: 'Live', line: 'Delivery starts, and impressions, clicks, CTR and spend appear in reports', center: ['Live', 'Reports'] },
  ],
  done: { stage: 'Live', title: 'Your campaign runs', line: 'Every step stays visible in the console, from the first brief to the last report.' },
  draft: {
    label: 'Campaign draft',
    name: 'Store opening',
    status: 'Not yet submitted',
    stats: [
      { value: '2', label: 'Cities targeted', tone: 'green' as AdvTone },
      { value: '2', label: 'Variants tested', tone: 'lilac' as AdvTone },
      { value: '1', label: 'Check to fix', tone: 'coral' as AdvTone },
    ],
    head: ['Item', 'Checked against', 'Status'],
    rows: [
      { item: ['Variant A', 'Native 1.91:1'], against: 'Size, format and content policy', status: 'Passed', kind: 'ok' as const },
      { item: ['Variant B', 'Display 300×250'], against: 'Image uploaded at 320×250', status: 'Fix size', kind: 'warn' as const },
      { item: ['Landing page', 'Store page'], against: 'Loads on desktop and phone', status: 'Passed', kind: 'ok' as const },
    ],
    asideTitle: 'Fix one image size before the campaign goes to approval.',
    aside: 'The console checks every variant and keeps a failed check visible. You fix it, test again and submit.',
    note: 'Illustrative campaign. It shows what the console prepares, not a real advertiser’s results.',
  },
}

/** Section 4a: six real ad units orbiting one card. `key` picks the unit from reel/Formats.tsx. */
export const advOrbit = {
  eyebrow: 'Formats',
  title: ['Runs in the formats', 'you already buy'],
  body: 'Native, display, video, push, banner and social bar. One campaign can carry several, and each one is checked at its own size.',
  sample: { label: 'Sample creative', value: 'Nila Botanics and LedgerLeaf' },
  tiles: [
    { key: 'native' as const, label: 'Native 1.91:1', tone: 'green' as AdvTone },
    { key: 'display' as const, label: 'Display 300×250', tone: 'lilac' as AdvTone },
    { key: 'video' as const, label: 'Video 16:9', tone: 'coral' as AdvTone },
    { key: 'push' as const, label: 'Push', tone: 'olive' as AdvTone },
    { key: 'banner' as const, label: 'Banner 728×90', tone: 'green' as AdvTone },
    { key: 'social' as const, label: 'Social bar', tone: 'lilac' as AdvTone },
  ],
  columns: [
    { tone: 'green' as AdvTone, title: 'Formats', body: 'Native, display, video, banner, push and social bar.' },
    { tone: 'lilac' as AdvTone, title: 'Targeting', body: 'Countries, regions, cities and a radius around them.' },
    { tone: 'coral' as AdvTone, title: 'Reporting', body: 'Impressions, clicks, CTR and spend for each campaign, with CSV export.' },
  ],
  bar: { strong: 'Not sure which format fits?', text: 'See each one at its real size before you choose.', link: { label: 'See every format', href: '/ad-formats' } as Link },
}

/** Section 4b: the pinned arc. Twelve tracked numbers in four groups ride its rim. */
export const advArc = {
  eyebrow: 'Also tracks',
  title: ['The numbers your', 'team already tracks.'],
  body: 'Impressions, clicks, spend and checks. Each report shows only what its campaign needs.',
  shownLabel: 'Shown in',
  exampleLabel: 'Illustrative example',
  groups: [
    { key: 'delivery', label: 'Delivery', tone: 'green' as AdvTone },
    { key: 'spend', label: 'Spend', tone: 'lilac' as AdvTone },
    { key: 'targeting', label: 'Targeting', tone: 'olive' as AdvTone },
    { key: 'results', label: 'Checks and results', tone: 'coral' as AdvTone },
  ],
  items: [
    { group: 'delivery', title: 'Impressions', sub: 'Times the ad was shown', body: 'How often the ad appeared on publisher pages, counted for each campaign and each day.', shown: 'Reports, Traffic chart', example: { value: '58,240', unit: 'impressions', line: 'One campaign over two weeks', rows: [['Delhi', '31,400'], ['Mumbai', '26,840']] } },
    { group: 'delivery', title: 'Clicks', sub: 'Visits the ad sent', body: 'Clicks from the ad to the landing page, shown next to the impressions that earned them.', shown: 'Reports', example: { value: '432', unit: 'clicks', line: 'From 58,240 impressions', rows: [['Native', '281'], ['Display', '151']] } },
    { group: 'delivery', title: 'CTR', sub: 'Clicks per hundred impressions', body: 'Click-through rate for each campaign and each creative, so the stronger variant is easy to see.', shown: 'Reports', example: { value: '0.74%', unit: 'CTR', line: '432 clicks from 58,240 impressions', rows: [['Variant A', '0.81%'], ['Variant B', '0.66%']] } },
    { group: 'spend', title: 'Budget', sub: 'The amount you set', body: 'The budget chosen before the campaign goes live. Spend is always shown against it.', shown: 'Campaigns', example: { value: '₹50,000', unit: 'budget', line: 'Set once, before launch', rows: [['Spent', '₹1,295.84'], ['Left', '₹48,704.16']] } },
    { group: 'spend', title: 'Spend', sub: 'What delivery has cost', body: 'Spend for each campaign and each day, with the CPM beside it.', shown: 'Reports, Finance', example: { value: '₹1,295.84', unit: 'spent', line: '58,240 impressions at ₹22.25 CPM', rows: [['CPM', '₹22.25'], ['Cost per conversion', '₹72.00']] } },
    { group: 'spend', title: 'Wallet', sub: 'Funds ready to spend', body: 'The wallet is funded by card or UPI, and campaigns draw from it as they deliver.', shown: 'Finance, Add funds', example: { value: '₹48,704.16', unit: 'in the wallet', line: 'After two weeks of delivery', rows: [['Added by UPI', '₹50,000'], ['Used', '₹1,295.84']] } },
    { group: 'targeting', title: 'Cities', sub: 'Where the ad shows', body: 'Results split by the cities the campaign targets.', shown: 'Reports', example: { value: '2', unit: 'cities', line: 'Delhi and Mumbai', rows: [['Delhi', '31,400'], ['Mumbai', '26,840']] } },
    { group: 'targeting', title: 'Regions', sub: 'Countries and regions', body: 'Wider targeting by country or region, for campaigns that are not tied to one city.', shown: 'Campaigns', example: { value: '3', unit: 'regions', line: 'North America, Europe and APAC', rows: [['Europe', 'Targeted'], ['APAC', 'Targeted']] } },
    { group: 'targeting', title: 'Radius', sub: 'Distance around a city', body: 'A radius around each city keeps delivery near the place that matters.', shown: 'Campaigns', example: { value: '25 km', unit: 'radius', line: 'Around each targeted city', rows: [['Delhi', '25 km'], ['Mumbai', '25 km']] } },
    { group: 'results', title: 'Pre-flight checks', sub: 'Tested before spend', body: 'Each variant is checked for size, format, content policy and a landing page that loads.', shown: 'Ad tester', example: { value: '4', unit: 'checks', line: 'Run on every variant', rows: [['Variant A', '4 of 4'], ['Variant B', '3 of 4']] } },
    { group: 'results', title: 'Approval status', sub: 'Reviewed before delivery', body: 'A campaign shows whether it is waiting, approved or sent back, so nothing runs unreviewed.', shown: 'Campaigns', example: { value: '1', unit: 'campaign waiting', line: 'Submitted and waiting for an admin', rows: [['Store opening', 'Waiting'], ['Weekend offer', 'Approved']] } },
    { group: 'results', title: 'Conversions', sub: 'What the clicks led to', body: 'Conversions counted for each campaign, with the cost of each one.', shown: 'Reports, Conversion tracking', example: { value: '18', unit: 'conversions', line: 'From 432 clicks', rows: [['Cost per conversion', '₹72.00'], ['Conversion rate', '4.17%']] } },
  ],
}
