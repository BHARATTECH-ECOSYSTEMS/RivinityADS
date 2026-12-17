import { FeatureBento } from '@/components/landing-v2/FeatureBento'
import { Hero } from '@/components/landing-v2/Hero'
import { DashboardPreview } from '@/components/landing-v2/DashboardPreview'
import { ConsoleShowcase } from '@/components/landing-v2/ConsoleShowcase'
import { MetricsStrip } from '@/components/landing-v2/MetricsStrip'
import { ExchangeArchitecture } from '@/components/landing-v2/ExchangeArchitecture'
import { ProcessTimeline } from '@/components/landing-v2/ProcessTimeline'
import { FaqSection } from '@/components/landing-v2/FaqSection'
import { Footer } from '@/components/landing/Footer'
import { Navbar } from '@/components/landing/Navbar'

export function HomePage() {
  return (
    <div className="ra-home min-h-screen bg-[var(--ra-bg)] text-[var(--ra-ink)]">
      <Navbar />
      <main>
        <Hero />
        <DashboardPreview />
        <FeatureBento />
        <ExchangeArchitecture />
        <MetricsStrip />
        <ConsoleShowcase />
        <ProcessTimeline />
        <FaqSection />
      </main>
      <Footer />
    </div>
  )
}
