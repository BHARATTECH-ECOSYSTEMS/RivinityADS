import type { Metadata } from 'next'
import { SiteRoot } from '@/components/reel/SiteRoot'
import { AdvertisersPage } from '@/components/site/AdvertisersPage'

export const metadata: Metadata = {
  title: 'Advertisers | RivinityADS',
  description: 'Reach buyers by city and region, set a budget, test creatives and track results in one console.',
}

export default function Page() {
  return (
    <SiteRoot>
      <AdvertisersPage />
    </SiteRoot>
  )
}
