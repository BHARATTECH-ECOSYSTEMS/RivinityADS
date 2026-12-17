import type { ReactNode } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

// Font and Ads Manager styles come from the (console) layout around this one.
export default function CampaignLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="am-top">
        <Link href="/" className="am-brand" aria-label="RivinityADS home">
          <svg
            width="26"
            height="26"
            viewBox="0 0 40 40"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M7 32V16.5C7 9.6 12.6 4 19.5 4S32 9.6 32 16.5V32 M14 32V17.5a5.5 5.5 0 0 1 11 0V24 M20 24l8 8" />
          </svg>
          Ads Manager
        </Link>
        <span className="am-divider" />
        <Link href="/campaigns/new">Create campaign</Link>
        <span className="am-demo">Demo</span>
        <Link href="/overview?view=campaigns" className="am-close" aria-label="Exit to campaigns">
          <X size={19} />
        </Link>
      </header>
      {children}
    </>
  )
}
