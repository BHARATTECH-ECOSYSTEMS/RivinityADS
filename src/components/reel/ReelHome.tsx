'use client'

import { useEffect, useState } from 'react'
import { ScrollTrigger } from './kit'
import './story.css'
import { SiteShell } from './SiteShell'
import { Hero } from './Hero'
import { Work } from './Work'
import { Services } from './Services'
import { Steps } from './Steps'
import { Voices } from './Voices'
import { LiveBoard } from './LiveBoard'
import { After } from './After'
import { Faq } from './Faq'
import { Cta } from './Cta'

export function ReelHome() {
  const [ready, setReady] = useState(false)

  // No intro screen: the page shows at once, and the hero plays its entrance a frame after mount.
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 60)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (ready) requestAnimationFrame(() => ScrollTrigger.refresh())
  }, [ready])

  return (
    <SiteShell ready={ready} className="rl-story">
      <Hero ready={ready} />
      <Work />
      <Services />
      <Steps />
      <Voices />
      <LiveBoard />
      <After />
      <Faq />
      <Cta />
    </SiteShell>
  )
}
