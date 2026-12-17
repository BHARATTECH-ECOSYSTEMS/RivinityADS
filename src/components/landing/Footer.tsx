import { landingFooter, landingNav } from '@/data/landing'
import { MotionFooter } from '@/components/ui/motion-footer'

export function Footer() {
  return (
    <MotionFooter
      brand={landingNav.brand}
      brandLabel={landingNav.brandLabel}
      brandDescription={landingFooter.brandDescription}
      ctaLabel={landingNav.cta}
      columns={landingFooter.columns}
      copyright={landingFooter.copyright}
      note={landingFooter.note}
      navigationLabel={landingFooter.navigationLabel}
    />
  )
}
