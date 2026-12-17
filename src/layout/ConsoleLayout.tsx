'use client'

import { useEffect, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ConsoleShell } from './ConsoleShell'
import type { ConsoleRole } from '@/data/navigation'
import { TooltipProvider } from '@/components/primitives/tooltip'
import { ToastProvider } from '@/components/shared/Toast'
import { ConsoleRoleProvider } from '@/components/shared/ConsoleRoleContext'
import { PageTransition } from '@/components/shared/PageTransition'

// Pages every role can open. They keep the shell of the console the visitor came from.
const sharedRoutes = ['/support', '/settings', '/reports']
const roleKey = 'rivinityads.console-role'
const noop = () => () => {}
function readRole(): ConsoleRole | null {
  try {
    const role = sessionStorage.getItem(roleKey)
    return role === 'publisher' || role === 'admin' ? role : null
  } catch {
    return null
  }
}

export function ConsoleLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const shared = sharedRoutes.includes(pathname)
  const ownRole: ConsoleRole = pathname.startsWith('/publisher') ? 'publisher' : pathname.startsWith('/admin') ? 'admin' : 'advertiser'
  // The server has no session storage, so shared pages render as advertiser until hydration reads it.
  const storedRole = useSyncExternalStore(noop, readRole, () => null)
  const role = shared ? (storedRole ?? 'advertiser') : ownRole

  const router = useRouter()
  // Advertisers have these pages inside Ads Manager; publishers and admins keep the shared ones.
  useEffect(() => {
    if (readRole() !== null) return
    const moved: Record<string, string> = { '/settings': '/overview?view=settings', '/support': '/overview?view=support' }
    if (moved[pathname]) router.replace(moved[pathname])
  }, [pathname, router])

  useEffect(() => {
    if (shared) return
    try {
      sessionStorage.setItem(roleKey, ownRole)
    } catch {
      // Storage can be unavailable (private mode); shared pages then fall back to the advertiser shell.
    }
  }, [shared, ownRole])

  if (pathname === '/campaigns/new' || pathname.startsWith('/campaigns/new/')) {
    return (
      <TooltipProvider>
        <ToastProvider>
          <ConsoleRoleProvider role="advertiser">{children}</ConsoleRoleProvider>
        </ToastProvider>
      </TooltipProvider>
    )
  }

  return (
    <TooltipProvider>
      <ToastProvider>
        <ConsoleShell role={role} current={pathname}>
          <ConsoleRoleProvider role={role}>
            <PageTransition pageKey={pathname}>{children}</PageTransition>
          </ConsoleRoleProvider>
        </ConsoleShell>
      </ToastProvider>
    </TooltipProvider>
  )
}
