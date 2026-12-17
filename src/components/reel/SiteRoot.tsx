import type { ReactNode } from 'react'
import { siteFonts } from './fonts'

export function SiteRoot({ children }: { children: ReactNode }) {
  return <div className={siteFonts}>{children}</div>
}
