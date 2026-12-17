import type { ReactNode } from 'react'
import { authAside } from '@/data/site'
import { AuthAside } from '@/components/site/AuthAside'
import { SiteRoot } from '@/components/reel/SiteRoot'
import '@/components/reel/reel.css'
import '@/components/reel/site.css'

type Mode = 'login' | 'signup' | 'forgot' | 'reset'

/** Auth pages in the site's look: the form on paper, the green panel beside it. */
export function AuthLayout({ children, mode = 'login' }: { children: ReactNode; mode?: Mode }) {
  return (
    <SiteRoot>
      <div className="rl rl--ready rl-auth">
        <main className="rl-auth__main">
          <div className="rl-auth__form">{children}</div>
          <p className="rl-auth__note">{authAside.note}</p>
        </main>
        <AuthAside title={authAside[mode].title} points={authAside.points} />
      </div>
    </SiteRoot>
  )
}
