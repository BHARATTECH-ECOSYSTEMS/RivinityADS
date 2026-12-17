export const PLATFORM_FEE_LABEL = '₹0.00 platform fee' // TODO: verify

export const landingNav = {
  links: [
    { label: 'Overview', href: '/#overview' },
    { label: 'Estimator', href: '/#estimator' },
    { label: 'Consoles', href: '/#consoles' },
    { label: 'How it Works', href: '/#how-it-works' },
    { label: 'Publisher Tag', href: '/publisher/placements' },
  ],
  brand: 'RivinityADS',
  brandLabel: 'RivinityADS home',
  cta: 'Launch Campaign',
  openMenu: 'Open navigation menu',
  closeMenu: 'Close navigation menu',
  navigationLabel: 'Main navigation',
  mobileNavigationLabel: 'Mobile navigation',
}

export const heroContent = {
  imageSrc: '/images/hero-photo.jpg', // TODO: replace with approved campaign photo
  imageAlt: 'Editorial campaign planning scene for the RivinityADS ad exchange',
  yieldLabel: 'Net yield',
  yieldValue: '+24.7%', // TODO: verify
  chartLabel: 'Monthly net yield',
  chartMonths: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  chartValues: [26, 34, 30, 48, 43, 62, 78], // TODO: verify
  estimatedLabel: 'Estimated',
  sampleLabel: '',
} as const

export const metricsStripContent = {
  statement:
    'Plan campaigns across global markets, target cities and regions, and track delivery alongside publisher earnings.',
  metrics: [
    { value: '190+', label: 'Countries & regions' }, // TODO: verify
    { value: '<38ms', label: 'Global edge latency' }, // TODO: verify
    { value: '1.2B+', label: 'Monthly impressions' }, // TODO: verify
    { value: PLATFORM_FEE_LABEL, label: '' },
  ],
  partnersLabel: 'Compatible with global creator & publisher ecosystems',
} as const

export const exchangeArchitectureContent = {
  eyebrow: 'EXCHANGE ARCHITECTURE',
  headingStart: 'Organised like an exchange, ',
  headingHighlight: 'not a black box.',
  description:
    'Every rupee flows transparently from your advertiser wallet through active regional campaigns into verified publisher placements.',
  walletTitle: 'Advertiser Wallet',
  activeBudgetLabel: 'Active budget',
  activeBudget: '₹1,50,000', // TODO: verify displayed budget.
  platformFeeLabel: PLATFORM_FEE_LABEL,
  walletDescription:
    'Direct Card / UPI balance · 100% allocated to verified media bids.',
  campaignsTitle: 'Active Campaigns',
  campaigns: [
    {
      title: 'Launch · Native 1.91:1',
      region: 'North America',
      description: 'In-feed editorial placements · Active',
    },
    {
      title: 'Retargeting · Display 300×250',
      region: 'Europe',
      description: 'High-viewability sidebar slots · Active',
    },
    {
      title: 'Brand · Video 16:9',
      region: 'APAC',
      description: 'Pre-flight verified in /ad-tester',
    },
  ],
  publisherSlotsTitle: 'Verified Publisher Slots',
  publisherSlots: [
    { domain: 'dailynews.com', status: '● Live', tone: 'black' },
    { domain: 'techworld.io', status: '✓ Approved', tone: 'black' },
    { domain: 'finstack.co', status: '◐ Pending QA', tone: 'black' },
    { domain: 'metropulse.net', status: '● Serving', tone: 'black' },
  ],
} as const

export const consoleShowcaseContent = {
  eyebrow: 'Advertiser, publisher, and admin tools',
  title: 'Campaign setup, review, and delivery in one place.',
  accordionLabel: 'Platform workflow details',
  workflow: [
    {
      title: 'Campaign Posting',
      description:
        'Set a budget, choose audiences by city or region worldwide, and select placements.',
    },
    {
      title: 'Pre-flight Ad Tester',
      description:
        'Preview creative formats and check landing pages before submitting a campaign for review.',
    },
    {
      title: 'Admin Approval',
      description:
        'Review campaign details and creative checks before approving ads for delivery.',
    },
    {
      title: 'Live Delivery',
      description:
        'Track delivery and forecast impressions across publisher inventory in multiple regions.',
    },
    {
      title: 'Publisher Script Studio',
      description:
        'Prepare a publisher tag and manage placements from the publisher console.',
    },
  ],
  forecastTitle: 'Impression and eCPM forecast',
  forecastLabel: 'Regional forecast',
  regionGroupLabel: 'Choose forecast region',
  forecastSeriesLabel: 'Illustrative impressions and eCPM',
  chartTimes: ['00', '06', '12', '18', '24'],
  impressionsSeriesLabel: 'Impressions',
  ecpmSeriesLabel: 'eCPM',
  regions: [
    {
      name: 'North America',
      ecpm: '₹84.20', // TODO: verify
      impressions: [18, 30, 25, 55, 66, 58, 84], // TODO: verify
      ecpmTrend: [22, 38, 34, 49, 45, 70, 76], // TODO: verify
    },
    {
      name: 'Europe',
      ecpm: '₹91.60', // TODO: verify
      impressions: [25, 35, 29, 62, 71, 64, 92], // TODO: verify
      ecpmTrend: [30, 43, 40, 56, 52, 75, 86], // TODO: verify
    },
    {
      name: 'APAC',
      ecpm: '₹78.40', // TODO: verify
      impressions: [14, 28, 22, 48, 62, 54, 80], // TODO: verify
      ecpmTrend: [18, 34, 31, 45, 42, 66, 72], // TODO: verify
    },
  ],
  blendedEcpmLabel: 'Blended eCPM',
  nextPayoutLabel: 'Next payout: in 6 days', // TODO: verify
  payoutLabel: 'Payout schedule',
  embedTitle: 'Publisher embed snippet',
  embedCopyLabel: 'Copy',
  embedCopiedLabel: 'Copied',
  embedErrorLabel: 'Could not copy. Please copy the snippet manually.',
  embedCopyAnnouncement: 'Embed snippet copied to clipboard.',
  embedSnippet:
    '<script async src="https://ads.rivinityads.in/tag.js" data-placement="YOUR_PLACEMENT_ID"></script>',
} as const

export const landingFooter = {
  brandDescription:
    'Campaign delivery and publisher tools for brands and publishers worldwide.',
  columns: [
    {
      heading: 'Platform',
      links: [
        { label: 'Advertisers', href: '/advertisers' },
        { label: 'Publishers', href: '/publishers' },
        { label: 'Ad Formats', href: '/ad-formats' },
      ],
    },
    {
      heading: 'Account',
      links: [
        { label: 'Log in', href: '/login' },
        { label: 'Get started', href: '/signup' },
        { label: 'Account help', href: '/forgot-password' },
      ],
    },
  ],
  copyright: '© 2026 RivinityADS',
  note: '₹0.00 Platform Fee · Built for brands & publishers worldwide',
  navigationLabel: 'Footer navigation',
} as const
