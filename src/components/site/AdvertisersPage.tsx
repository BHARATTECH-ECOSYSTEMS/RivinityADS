'use client'

import { advertisersPage as D } from '@/data/site'
import { Cta } from '@/components/reel/Cta'
import { SiteShell } from '@/components/reel/SiteShell'
import { PageHero } from './PageHero'
import { HeroVisual } from './adv/HeroVisual'
import { AudienceStack } from './adv/AudienceStack'
import { CampaignExamples } from './adv/CampaignExamples'
import { CampaignDial } from './adv/CampaignDial'
import { FormatOrbit } from './adv/FormatOrbit'
import { MetricArc } from './adv/MetricArc'
import './adv/adv.css'

export function AdvertisersPage() {
  return (
    <SiteShell className="adv">
      <PageHero lead={D.hero.lead} words={D.hero.words} body={D.hero.body} primary={D.hero.primary} secondary={D.hero.secondary} align="split">
        <HeroVisual />
      </PageHero>
      <AudienceStack />
      <CampaignExamples />
      <CampaignDial />
      <FormatOrbit />
      <MetricArc />
      <Cta data={D.cta} band={false} />
    </SiteShell>
  )
}
