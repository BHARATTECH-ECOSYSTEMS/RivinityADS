'use client'

import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  BarChart3,
  Bell,
  ChevronDown,
  CircleHelp,
  CircleUserRound,
  FileCheck,
  Globe2,
  House,
  LayoutDashboard,
  Megaphone,
  Menu,
  PanelLeft,
  PanelTop,
  Receipt,
  Search,
  Settings2,
  ShoppingBag,
  Target,
  Users,
  Wallet,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import { getNavGroups, type ConsoleRole, type NavItem } from '@/data/navigation'
import { mockConsoleNotifications } from '@/data/console'

/** The page-bar heading, so a page can avoid repeating it as its own title. */
export const ShellHeading = createContext<string | null>(null)

// Top-level pages carry an icon; pages inside a collapsible section are plain, indented text.
const itemIcons: Record<string, LucideIcon> = {
  overview: House,
  campaigns: Megaphone,
  events: Target,
  products: ShoppingBag,
  'publisher-dashboard': House,
  'admin-dashboard': House,
}
const groupIcons: Record<string, LucideIcon> = {
  Tools: Wrench,
  Billing: Receipt,
  Settings: Settings2,
  Inventory: Globe2,
  Insights: BarChart3,
  Money: Wallet,
  Account: CircleUserRound,
  People: Users,
  Review: FileCheck,
  Operations: PanelTop,
}

const roles: Record<ConsoleRole, { brand: string; home: string; support: string; settings: string }> = {
  advertiser: { brand: 'Ads Manager', home: '/overview', support: '/overview?view=support', settings: '/overview?view=settings' },
  publisher: { brand: 'Publisher', home: '/publisher', support: '/support', settings: '/settings' },
  admin: { brand: 'Admin', home: '/admin', support: '/admin/support', settings: '/admin/settings' },
}

// Roots that own nested routes light up only on an exact match.
const roots = new Set(['/overview', '/publisher', '/admin'])
function isActive(href: string, current: string) {
  if (href === current) return true
  return !href.includes('?') && !roots.has(href) && current.startsWith(href + '/')
}

/** Closes a small menu on an outside press or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open, close])
  return ref
}

type ShellProps = {
  role: ConsoleRole
  /** The current location as nav hrefs spell it, e.g. "/overview?view=billing" or "/reports". */
  current: string
  /** Page-bar heading; defaults to the active menu item's title. */
  title?: string
  /** Buttons on the right of the page bar, e.g. Ads Manager's Create menu. */
  actions?: ReactNode
  account?: string
  children: ReactNode
}

export function ConsoleShell({ role, current, title, actions, account = 'RivinityADS', children }: ShellProps) {
  const router = useRouter()
  const meta = roles[role]
  const groups = getNavGroups(role)
  const pages = groups.flatMap((g) => g.items)
  const active: NavItem | undefined = pages.find((p) => isActive(p.href, current))
  const heading = title ?? active?.title ?? active?.label ?? meta.brand

  const [mobile, setMobile] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  // Sections open by default only when they hold the current page, as in the reference.
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const isOpen = (t: string, items: NavItem[]) => open[t] ?? items.some((i) => i === active)

  const [menu, setMenu] = useState<'' | 'search' | 'alerts' | 'account'>('')
  const close = useCallback(() => setMenu(''), [])
  const bar = useDismiss(menu === 'search' || menu === 'alerts', close)
  const foot = useDismiss(menu === 'account', close)
  const toggle = (name: typeof menu) => setMenu(menu === name ? '' : name)
  const [query, setQuery] = useState('')
  const [notifications, setNotifications] = useState(mockConsoleNotifications)
  const unread = notifications.filter((n) => !n.read).length
  const q = query.trim().toLowerCase()
  const results = (q ? pages.filter((p) => `${p.label} ${p.title ?? ''}`.toLowerCase().includes(q)) : pages).slice(0, 8)
  function go(href: string) {
    router.push(href)
    setQuery('')
    close()
  }

  const link = (item: NavItem, sub: boolean) => {
    const Icon = sub ? null : (itemIcons[item.id] ?? LayoutDashboard)
    return (
      <Link
        key={item.id}
        href={item.href}
        className={sub ? 'ov-sub' : undefined}
        aria-current={item === active ? 'page' : undefined}
        onClick={() => setMobile(false)}
      >
        {Icon && <Icon />}
        {item.label}
      </Link>
    )
  }

  return (
    <div className={collapsed ? 'ov is-collapsed' : 'ov'}>
      {mobile && <button className="ov-mask" aria-label="Close menu" onClick={() => setMobile(false)} />}
      <aside className={mobile ? 'ov-nav expanded' : 'ov-nav'} aria-label={`${meta.brand} navigation`}>
        <div className="ov-brand">
          <Link className="am-brand" href={meta.home} aria-label={`RivinityADS ${meta.brand}`}>
            <svg width="22" height="22" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true">
              <path d="M7 32V16.5C7 9.6 12.6 4 19.5 4S32 9.6 32 16.5V32 M14 32V17.5a5.5 5.5 0 0 1 11 0V24 M20 24l8 8" />
            </svg>
            {meta.brand}
          </Link>
          <span className="am-demo">Demo</span>
          <button className="ov-icon ov-collapse" aria-label="Close sidebar" onClick={() => (mobile ? setMobile(false) : setCollapsed(true))}>
            {mobile ? <X size={18} /> : <PanelLeft size={18} />}
          </button>
        </div>

        <nav className="ov-links">
          {groups.map((group, gi) =>
            group.title ? (
              <div key={group.title} className="ov-group">
                <button
                  className="ov-group-head"
                  aria-expanded={isOpen(group.title, group.items)}
                  onClick={() => setOpen({ ...open, [group.title!]: !isOpen(group.title!, group.items) })}
                >
                  {(() => {
                    const Icon = groupIcons[group.title] ?? LayoutDashboard
                    return <Icon />
                  })()}
                  {group.title}
                  <ChevronDown className="ov-chev" />
                </button>
                {isOpen(group.title, group.items) && <div className="ov-group-items">{group.items.map((item) => link(item, true))}</div>}
              </div>
            ) : (
              <div key={gi} className="ov-group">
                {group.items.map((item) => link(item, false))}
              </div>
            ),
          )}
        </nav>

        <div className="ov-pop-wrap ov-me" ref={foot}>
          <button className="ov-account" aria-label="Account menu" aria-expanded={menu === 'account'} onClick={() => toggle('account')}>
            <i>{account[0]}</i>
            <span>{account}</span>
          </button>
          {menu === 'account' && (
            <div className="ov-pop ov-pop--account">
              <p>{account} · Local demo account</p>
              <Link href={meta.settings} onClick={close}>
                Settings
              </Link>
              {role === 'advertiser' && (
                <Link href="/overview?view=billing" onClick={close}>
                  Billing
                </Link>
              )}
              <Link href={meta.support} onClick={close}>
                Help and support
              </Link>
              <hr />
              <Link href="/login" onClick={close}>
                Sign out
              </Link>
            </div>
          )}
        </div>
      </aside>

      <div className="ov-page">
        <header className="ov-bar" ref={bar}>
          <button className="ov-icon ov-mobile" aria-label="Open navigation" aria-expanded={mobile} onClick={() => setMobile(true)}>
            <Menu size={18} />
          </button>
          {collapsed && (
            <button className="ov-icon ov-reopen" aria-label="Open sidebar" onClick={() => setCollapsed(false)}>
              <PanelLeft size={18} />
            </button>
          )}
          <h1>{heading}</h1>

          <div className="ov-bar-tools">
            <div className="ov-pop-wrap">
              <button className="ov-icon" aria-label="Search pages" aria-expanded={menu === 'search'} onClick={() => toggle('search')}>
                <Search size={18} />
              </button>
              {menu === 'search' && (
                <div className="ov-pop ov-pop--search">
                  <input
                    autoFocus
                    type="search"
                    placeholder="Search pages"
                    aria-label="Search pages"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && results[0]) go(results[0].href)
                    }}
                  />
                  {results.length ? (
                    results.map((p) => (
                      <button key={p.id} onClick={() => go(p.href)}>
                        {p.title ?? p.label}
                      </button>
                    ))
                  ) : (
                    <p>No pages match “{query}”.</p>
                  )}
                </div>
              )}
            </div>

            <div className="ov-pop-wrap">
              <button className="ov-icon" aria-label={`Notifications, ${unread} unread`} aria-expanded={menu === 'alerts'} onClick={() => toggle('alerts')}>
                <Bell size={18} />
                {unread > 0 && <b className="ov-dot" aria-hidden="true" />}
              </button>
              {menu === 'alerts' && (
                <div className="ov-pop ov-pop--alerts">
                  <div className="ov-pop-head">
                    <strong>Notifications</strong>
                    <button disabled={!unread} onClick={() => setNotifications((list) => list.map((n) => ({ ...n, read: true })))}>
                      Mark all as read
                    </button>
                  </div>
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      className={n.read ? undefined : 'is-unread'}
                      onClick={() => setNotifications((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}
                    >
                      <strong>{n.title}</strong>
                      <span>{n.description}</span>
                      <small>{n.time}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link className="ov-icon" href={meta.support} aria-label="Help and support" title="Help and support" aria-current={isActive(meta.support, current) ? 'page' : undefined}>
              <CircleHelp size={18} />
            </Link>
            {actions}
          </div>
        </header>
        <main className="ov-main">
          <ShellHeading.Provider value={heading}>{children}</ShellHeading.Provider>
        </main>
      </div>
    </div>
  )
}
