// `title` overrides the page-bar heading when it differs from the menu label (e.g. "Billing Activity").
export type NavItem = { id: string; label: string; href: string; title?: string }
// A group with a title is a collapsible section in the sidebar; one without is a plain list.
export type NavGroup = { title?: string; items: NavItem[] }
export type ConsoleRole = 'advertiser' | 'publisher' | 'admin'

// The advertiser console is Ads Manager, laid out like ChatGPT Ads Manager: a short list of main
// pages, then collapsible Tools, Billing and Settings. Views live at /overview?view=...; tools with
// no Ads Manager view yet keep their own routes inside the same shell.
export const advertiserNavGroups: NavGroup[] = [
  {
    items: [
      { id: 'overview', label: 'Overview', href: '/overview' },
      { id: 'campaigns', label: 'Campaigns', href: '/overview?view=campaigns' },
      { id: 'events', label: 'Conversions', href: '/overview?view=events' },
      { id: 'products', label: 'Product feeds', href: '/overview?view=products' },
    ],
  },
  {
    title: 'Tools',
    items: [
      { id: 'history', label: 'Change history', href: '/overview?view=history' },
      { id: 'audiences', label: 'Audiences', href: '/overview?view=audiences' },
      { id: 'reports', label: 'Reports', href: '/reports' },
      { id: 'traffic-chart', label: 'Traffic chart', href: '/traffic-chart' },
      { id: 'ad-tester', label: 'Ad tester', href: '/ad-tester' },
      { id: 'post-ad', label: 'Post ad', href: '/post-ad' },
      { id: 'console', label: 'Advertiser console', href: '/overview?view=console' },
    ],
  },
  {
    title: 'Billing',
    items: [
      { id: 'billing', label: 'Overview', href: '/overview?view=billing', title: 'Billing' },
      { id: 'billing-activity', label: 'Activity', href: '/overview?view=billing&tab=activity', title: 'Billing activity' },
      { id: 'billing-documents', label: 'Documents', href: '/overview?view=billing&tab=documents', title: 'Billing documents' },
      { id: 'billing-settings', label: 'Settings', href: '/overview?view=billing&tab=settings', title: 'Billing settings' },
    ],
  },
  {
    title: 'Settings',
    items: [
      { id: 'settings', label: 'General', href: '/overview?view=settings', title: 'Settings' },
      { id: 'users', label: 'Users', href: '/overview?view=users', title: 'Users' },
    ],
  },
]

export const publisherNavGroups: NavGroup[] = [
  {
    items: [{ id: 'publisher-dashboard', label: 'Dashboard', href: '/publisher' }],
  },
  {
    title: 'Inventory',
    items: [
      { id: 'publisher-websites', label: 'Websites', href: '/publisher/websites' },
      { id: 'publisher-placements', label: 'Ad Placements', href: '/publisher/placements' },
    ],
  },
  {
    title: 'Insights',
    items: [
      { id: 'publisher-statistics', label: 'Statistics', href: '/publisher/statistics' },
      { id: 'publisher-earnings', label: 'Earnings', href: '/publisher/earnings' },
      { id: 'reports', label: 'Reports', href: '/reports' },
    ],
  },
  {
    title: 'Money',
    items: [{ id: 'publisher-payments', label: 'Payments', href: '/publisher/payments' }],
  },
  {
    title: 'Account',
    items: [
      { id: 'settings', label: 'Settings', href: '/settings' },
      { id: 'support', label: 'Support', href: '/support' },
    ],
  },
]

export const adminNavGroups: NavGroup[] = [
  {
    items: [{ id: 'admin-dashboard', label: 'Dashboard', href: '/admin' }],
  },
  {
    title: 'People',
    items: [
      { id: 'admin-users', label: 'Users', href: '/admin/users' },
      { id: 'admin-advertisers', label: 'Advertisers', href: '/admin/advertisers' },
      { id: 'admin-publishers', label: 'Publishers', href: '/admin/publishers' },
    ],
  },
  {
    title: 'Review',
    items: [
      { id: 'admin-websites', label: 'Websites', href: '/admin/websites' },
      { id: 'admin-campaigns', label: 'Campaign Review', href: '/admin/campaigns' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { id: 'admin-support', label: 'Support Tickets', href: '/admin/support' },
      { id: 'admin-billing', label: 'Billing', href: '/admin/billing' },
      { id: 'reports', label: 'Reports', href: '/reports' },
      { id: 'admin-settings', label: 'Platform Settings', href: '/admin/settings' },
    ],
  },
]

export const navGroups = advertiserNavGroups

// Role-based navigation is a UI convenience; real permissions must be enforced by the backend.
export function getNavGroups(role: ConsoleRole): NavGroup[] {
  if (role === 'publisher') return publisherNavGroups
  if (role === 'admin') return adminNavGroups
  return advertiserNavGroups
}