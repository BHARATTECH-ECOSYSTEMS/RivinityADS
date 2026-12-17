import type { Metadata } from 'next'
import { SiteRoot } from '@/components/reel/SiteRoot'
import { PublishersPage } from '@/components/site/PublishersPage'

export const metadata: Metadata = {
  title: 'Publishers | RivinityADS',
  description: 'Add your website, paste one tag, create placements and track earnings.',
}

export default function Page() {
  return (
    <SiteRoot>
      <PublishersPage />
    </SiteRoot>
  )
}
