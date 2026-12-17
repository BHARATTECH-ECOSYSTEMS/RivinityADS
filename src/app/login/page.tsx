import { SiteRoot } from '@/components/reel/SiteRoot'
import { LiquidAuth } from '@/components/site/LiquidAuth'

export default function LoginPage() {
  return (
    <SiteRoot>
      <LiquidAuth initial="login" />
    </SiteRoot>
  )
}
