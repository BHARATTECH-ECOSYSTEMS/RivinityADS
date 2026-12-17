import type { Metadata } from 'next'
import { SiteRoot } from '@/components/reel/SiteRoot'
import { FormatsPage } from '@/components/site/FormatsPage'

export const metadata: Metadata = {
  title: 'Ad formats | RivinityADS',
  description: 'Banner, native, popunder, push and social bar, each shown where it serves on a page.',
}

export default function Page() {
  return (
    <SiteRoot>
      <FormatsPage />
    </SiteRoot>
  )
}
