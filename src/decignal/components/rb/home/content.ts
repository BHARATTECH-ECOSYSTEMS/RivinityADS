import { reelNav } from '@/data/reel'
import { formatsPage } from '@/data/site'
export const CTA = { primary: reelNav.cta.label, href: reelNav.cta.href }
export const HERO = {
  headline: ['Bring your ads to the pages people read', 'and earn from the space on your site'],
  audience:
    'With RivinityADS, advertisers can set a budget, test creative and track clicks. Publishers choose where ads appear and see what each placement earns.',
  secondary: 'For publishers',
  secondaryHref: '/publishers',
}
export const FUNCTIONS = {
  plan: { name: 'Campaign', tone: 'cobalt' },
  creative: { name: 'Creative', tone: 'tangerine' },
  measure: { name: 'Reporting', tone: 'emerald' },
}
export const LAUNCH = [
  {
    function: 'plan',
    code: '01',
    title: 'Campaign builder',
    problemShort: 'Where should my ad run?',
    inputs: ['Locations', 'audiences', 'budget'],
    outputs: ['A scheduled campaign draft'],
    humanOwner: 'Budget and dates',
    href: '/campaigns/new',
    more: '/advertisers',
  },
  {
    function: 'creative',
    code: '02',
    title: 'Ad Tester',
    problemShort: 'How will my ad look?',
    inputs: ['Image', 'headline', 'destination'],
    outputs: ['A preview in the selected format'],
    humanOwner: 'Creative and landing page',
    href: '/ad-tester',
    more: '/ad-formats',
  },
  {
    function: 'measure',
    code: '03',
    title: 'Performance',
    problemShort: 'Which ads earn clicks?',
    inputs: ['Date range', 'campaigns', 'metrics'],
    outputs: ['A report you can export as CSV'],
    humanOwner: 'Spend and click rate',
    href: '/overview',
    more: '/overview?view=campaigns',
  },
] as const
export const DESKS = LAUNCH.map((a, i) => ({
  code: a.code,
  fn: a.function,
  lead: ['Plan', 'Preview', 'Measure'][i],
  short: a.title,
  k: ['sheet', 'sup', 'erp'][i],
  inK: ['Choose an audience', 'Preview the ad', 'Compare results'][i],
  inText: [
    'Launch a running shoe in Mumbai over seven days.',
    'Compare two headlines for the same pair of shoes.',
    'See how the first week performed in Mumbai.',
  ][i],
  linked: ['₹750 a day for seven days', 'Two variants, one product page', '12,000 impressions and 240 clicks'][i],
  team: LAUNCH.map((b, j) => ({
    fn: b.function,
    k: b.code,
    p: [0.92, 0.65, 0.42][j],
    doing: [
      ['Target Mumbai', 'Add a product image', 'Choose clicks as the goal'],
      ['Select native placements', 'Compare headlines', 'Label each variant'],
      ['Filter by location', 'Compare ads A and B', 'Check cost per click'],
    ][i][j],
  })),
  flag: [
    'Confirm the spending limit before review.',
    'Does the offer match the product page?',
    'Which headline should run next week?',
  ][i],
  prepared: [
    ['₹5,250 planned spend', 'Click objective'],
    ['A · Light on your feet', 'B · Made for city runs'],
    ['A · 140 clicks', 'B · 100 clicks'],
  ][i],
  acts: ['Open tool', 'Learn more'],
  href: a.href,
  more: a.more,
}))
export const audienceLinks = [
  ['Advertisers', '/advertisers'],
  ['Publishers', '/publishers'],
  ['Creative teams', '/ad-tester'],
  ['Media buyers', '/overview'],
]
export const HOME = {
  evidence: { headline: ['', 'your campaign'] },
  exampleNote: 'Illustrative campaign data',
  sources: {
    headline: ['One creative,', 'different placements'],
    note: 'Choose a format to see where your ad appears.',
    items: formatsPage.formats.map((f) => ({ ...f, text: f.description })),
    link: 'Explore ad formats',
    sink: { k: 'RivinityADS', v: 'Ad formats' },
  },
  start: {
    headline: ['Your campaign', 'toolkit'],
    lede: 'Go from a first draft to the results of your last campaign.',
    all: 'Explore Ads Manager',
    output: 'What you get',
    review: 'What to check',
    open: 'Explore',
  },
  audience: {
    for: 'For',
    wheel: audienceLinks.map(([name]) => name),
    line: 'Each side of the exchange has its own tools. Choose the workspace that fits your role.',
  },
  changes: {
    outs: 'Campaign snapshot',
    headline: ['Turn page space', 'into ad space'],
    steps: [
      { k: 'Add your website', text: 'Register your domain and choose a spot for an ad.' },
      { k: 'Test the placement', text: 'Copy the async tag into your page and check how it fits.' },
      { k: 'Track earnings', text: 'Compare delivery and earnings across placements.' },
    ],
    tones: ['cobalt', 'emerald', 'violet'],
    feet: ['Example placement', 'Before you publish', 'Sample publisher report'],
    link: 'Explore publisher tools',
  },
  start2: { headline: ['From campaign draft', 'to first impression'], link: 'Launch Campaign' },
}
export const HOW_PAGE = {
  hero: { lengths: ['Draft', 'Review', 'Delivery'] },
  stages: { lede: 'Choose your goal, check the creative and see how the campaign performs after approval.' },
}
export const V3_ROAD = {
  stops: [
    {
      place: 'plan',
      title: 'Set a goal',
      text: 'Choose your audience, dates and daily budget.',
      out: { label: 'Next', text: 'Add your creative.' },
    },
    {
      place: 'test',
      title: 'Check the ad',
      text: 'Preview the placement and submit the campaign for review.',
      out: { label: 'Next', text: 'Check approval status.' },
    },
    {
      place: 'report',
      title: 'Read the results',
      text: 'Compare clicks, impressions and spend over time.',
      out: { label: 'Next', text: 'Export a report.' },
    },
  ],
}
