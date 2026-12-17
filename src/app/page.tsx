import type { Metadata } from 'next'
import { ReelHome } from '@/components/reel/ReelHome'
import { SiteRoot } from '@/components/reel/SiteRoot'

export const metadata: Metadata = {
  title: 'RivinityADS | From idea to campaign',
  description:
    'Plan campaigns across global markets, test creatives pre-flight, get approved and track live delivery, with publisher tools in the same exchange.',
}

export default function Home() {
  return (
    <SiteRoot>
      <ReelHome />
    </SiteRoot>
  )
}
