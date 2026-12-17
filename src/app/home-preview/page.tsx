import { Logo } from '@/components/reel/kit'
import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import Placement from './ProofBench'
import s from './bench.module.css'

export const metadata = {
  title: 'Start creating | RivinityADS',
  description: 'Find your ad placement. Launch campaigns or earn from placements on your website.',
  robots: { index: false, follow: false },
}

export default function HomePreview() {
  return <main className={s.page} id="top">
    <nav aria-label="Main" className={s.nav}>
      <a href="#top" aria-label="Rivinity Ads home" className={s.brand}>
        <Logo size={35}/><span>Rivinity<b>ADS</b></span>
      </a>
      <div className={s.links}>
        <Link href="/advertisers">Advertisers</Link>
        <Link href="/publishers">Publishers</Link>
        <Link href="/ad-formats">Ad formats</Link>
      </div>
      <Link className={s.account} href="/login">Log in <ArrowUpRight size={16}/></Link>
    </nav>

    <section className={s.hero} aria-labelledby="home-preview-title">
      <div className={s.copy}>
        <p className={s.eyebrow}><span/> The ad exchange for both sides</p>
        <h1 id="home-preview-title">Start<br/><em>creating.</em></h1>
        <p className={s.dek}>Launch campaigns that reach the right audience, or earn from the ad space on your site.</p>
        <div className={s.actions}>
          <Link className={s.cta} href="/campaigns/new">Launch a campaign <ArrowUpRight size={20}/></Link>
          <Link className={s.publisher} href="/publishers">For publishers <ArrowUpRight size={15}/></Link>
        </div>
      </div>
      <Placement/>
    </section>
  </main>
}
