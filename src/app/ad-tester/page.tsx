import { AdTesterWorkspace } from '@/components/AdTester/AdTesterWorkspace'
import { ConsoleLayout } from '@/layout/ConsoleLayout'
import { managerFont } from '@/features/advertiser/managerFont'
import '@/features/advertiser/manager.css'
import '@/features/advertiser/overview.css'

export const metadata = {
  title: 'Ad Tester | RivinityADS',
  description: 'Preview creative across simulated ad placements.',
}

// Lives outside the (console) folder, so it brings the console font and styles itself.
export default function AdTesterPage() {
  return (
    <div className={`manager ${managerFont.variable}`}>
      <ConsoleLayout>
        <AdTesterWorkspace />
      </ConsoleLayout>
    </div>
  )
}
