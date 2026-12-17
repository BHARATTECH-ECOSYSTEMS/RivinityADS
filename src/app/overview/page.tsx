import { managerFont } from '@/features/advertiser/managerFont'
import { AdsOverview } from '@/features/advertiser/AdsOverview'
import '@/features/advertiser/manager.css'
import '@/features/advertiser/overview.css'

export const metadata = { title: 'Ads Manager | RivinityADS' }

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ view?: string; tab?: string }> }) {
  const { view, tab } = await searchParams
  return (
    <div className={`manager ${managerFont.variable}`}>
      <AdsOverview view={view || 'overview'} tab={tab} />
    </div>
  )
}
