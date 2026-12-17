import type { Metadata } from 'next'
import { SiteRoot } from '@/components/reel/SiteRoot'
import { ContactPage } from '@/components/site/ContactPage'

export const metadata: Metadata = {
  title: 'Contact | RivinityADS',
  description: 'Questions about a campaign, a placement or a payout go to support.',
}

export default function Page() {
  return <SiteRoot><ContactPage /></SiteRoot>
}
