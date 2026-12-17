import type { ReactNode } from 'react'
import { managerFont } from '@/features/advertiser/managerFont'
import { ConsoleLayout } from '@/layout/ConsoleLayout'
import '@/features/advertiser/manager.css'
import '@/features/advertiser/overview.css'

// Same font and styles as Ads Manager (/overview), so every console page shares one shell.

export default function ConsoleRootLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`manager ${managerFont.variable}`}>
      <ConsoleLayout>{children}</ConsoleLayout>
    </div>
  )
}