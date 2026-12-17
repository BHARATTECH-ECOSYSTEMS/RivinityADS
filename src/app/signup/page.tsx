import { SiteRoot } from '@/components/reel/SiteRoot'
import { LiquidAuth } from '@/components/site/LiquidAuth'

export default function SignupPage() {
  return (
    <SiteRoot>
      <LiquidAuth initial="signup" />
    </SiteRoot>
  )
}
