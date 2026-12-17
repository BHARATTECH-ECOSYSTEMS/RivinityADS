'use client'

import { useContext, type ReactNode } from 'react'
import { ShellHeading } from '@/layout/ConsoleShell'

export type PageCrumb = { label: string; href?: string }

type PageHeaderProps = {
  // Still accepted so existing pages compile; not rendered (see below).
  breadcrumbs?: PageCrumb[]
  title: string
  description: string
  action?: ReactNode
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  // Matches the Ads Manager section heading: the page bar above holds the h1 and the sidebar shows
  // where the page sits, so there is no breadcrumb trail (the reference has none either).
  // Inside the console the page bar already shows this title; keep it for screen readers only.
  const repeated = useContext(ShellHeading) === title
  return (
    <header className="mb-8 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 flex-1">
        <h2 className={repeated ? 'sr-only' : 'text-2xl font-medium leading-7 text-[#0d0d0d] max-sm:text-xl'}>{title}</h2>
        <p className={repeated ? 'text-[13px] leading-5 text-[#5d5d5d]' : 'mt-2 text-[13px] leading-5 text-[#5d5d5d]'}>{description}</p>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </header>
  )
}
