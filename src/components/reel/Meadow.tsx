'use client'

import { useState, useRef, useEffect } from 'react'
import { ArrowUpRight, ArrowRight, ArrowDown, Menu, X } from 'lucide-react'
import { Go, Logo, gsap, ScrollTrigger, reduced } from './kit'
import { MoodDoodle } from './MoodDoodle'
import { Footer } from './Footer'
import { Faq } from './Faq'
import { NativeUnit, DisplayUnit, BannerUnit, PushUnit, SocialUnit } from './Formats'

const placements = [
  ['Native','An ad that follows the layout of an article or feed.', NativeUnit],
  ['Display','A dedicated visual spot for your product and call to action.', DisplayUnit],
  ['Banner','A wide placement above or between blocks of content.', BannerUnit],
  ['Push','A short notification for people who have opted in.', PushUnit],
  ['Social bar','A compact message that sits at the edge of the page.', SocialUnit],
] as const
const steps = [
  ['Set your audience','Pick the locations, dates and daily budget for your campaign.', 'tag','Build a campaign','/campaigns/new'],
  ['Check your creative','Try a headline and image together. See how they fit before sending your ad for review.', 'cone','Open Ad Tester','/ad-tester'],
  ['Follow the results','Once approved, compare impressions, clicks and spend to decide what to run next.', 'gear','Open Ads Manager','/overview'],
] as const

function Showcase(){
  const [index,setIndex]=useState(0)
  const section=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(reduced() || !section.current) return
    const media=gsap.matchMedia()
    media.add('(min-width: 901px)',()=>{
      ScrollTrigger.create({
        trigger:section.current,
        start:'center 72%',end:'center 30%',
        onUpdate:({progress})=>{
          if(section.current?.contains(document.activeElement))return
          setIndex(Math.min(placements.length-1, Math.floor(progress*placements.length)))
        }
      })
    })
    return ()=>media.revert()
  },[])
  const [title,description,Example]=placements[index]
  return <section ref={section} className="md-formats" id="formats">
    <div><h2>Find your fit<span>.</span></h2>
    <div className="md-options">{placements.map(([name],i)=>
      <button key={name} aria-pressed={index===i} onClick={()=>setIndex(i)} onPointerMove={e=>{if(e.pointerType==='mouse')setIndex(i)}} onFocus={()=>setIndex(i)}>{name}<ArrowUpRight/></button>
    )}</div><Go href="/ad-formats">Explore ad formats <ArrowRight size={18}/></Go></div>
    <div className="md-preview" data-index={index} aria-live="polite">
      <div className="md-sample" key={title}><div className={'rl-fmt rl-fmt--'+title.split(' ')[0].toLowerCase()}><Example/></div></div>
      <p>{description}</p>
    </div>
  </section>
}

export default function Meadow(){
  const root=useRef<HTMLDivElement>(null)
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    if(reduced()) return
    const ctx=gsap.context(()=>{
      gsap.from('.md-copy > *',{y:26,opacity:0,stagger:.09,duration:.8,ease:'power3.out'})
      gsap.to('.md-copy',{yPercent:-30,opacity:0,scrollTrigger:{trigger:'.md-hero',start:'top top',end:'80% top',scrub:true}})
      gsap.to('.md-land',{yPercent:16,scrollTrigger:{trigger:'.md-hero',start:'top top',end:'bottom top',scrub:true}})
      gsap.from('.md-fan > a',{xPercent:i=>i?-43:43,rotation:i=>i?-12:12,y:65,scrollTrigger:{trigger:'.md-fan',start:'top 95%',end:'center 60%',scrub:.45}})
      gsap.from('.md-preview',{clipPath:'inset(45% 4% 45% 4% round 60px)',scrollTrigger:{trigger:'.md-preview',start:'top 95%',end:'center 65%',scrub:.4}})
      gsap.from('.md-road article',{y:65,opacity:0,rotation:4,stagger:.22,scrollTrigger:{trigger:'.md-road',start:'top 88%',end:'center 58%',scrub:.4}})
      gsap.from('.md-road path',{strokeDashoffset:1,scrollTrigger:{trigger:'.md-road',start:'top 80%',end:'bottom 65%',scrub:true}})
    },root)
    document.fonts.ready.then(()=>ScrollTrigger.refresh())
    return ()=>ctx.revert()
  },[])
  return <div ref={root} className="md-home">
    <header className="md-hero">
      <div className="md-land" role="img" aria-label="A fluffy orange star leaps over a meadow with a megaphone"/>
      <nav className="md-nav" onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}>
        <Go className="md-logo" href="/"><Logo size={34}/>RivinityADS</Go>
        <div className="md-links" id="site-links" data-open={open} onClick={()=>setOpen(false)}>
          <Go href="/advertisers">Advertisers</Go><Go href="/publishers">Publishers</Go>
          <Go href="#formats">Ad formats</Go><Go href="/contact">Contact</Go>
        </div>
        <div className="md-account"><Go href="/login">Log in</Go><Go className="md-pill" href="/signup">Get started <ArrowUpRight size={17}/></Go>
        <button aria-label={open?'Close menu':'Open menu'} aria-controls="site-links" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button></div>
      </nav>
      <div className="md-copy">
        <h1>Ads that<br/>stand out<span>.</span></h1>
        <p>Reach new audiences or earn from your website. RivinityADS connects advertisers and publishers in one ad exchange.</p>
        <div className="md-actions"><Go className="md-pill" href="/overview">Launch campaign <ArrowUpRight size={20}/></Go><Go href="/publishers">For publishers <ArrowRight size={18}/></Go></div>
      </div>
      <a className="md-scroll" aria-label="Scroll to platform" href="#platform"><ArrowDown/></a>
    </header>
    <main>
      <section className="md-platform" id="platform">
        <h2>Two sides. <MoodDoodle mood="delighted" className="rl-spark"/> One exchange.</h2>
        <div className="md-fan">
        {(['advertisers','publishers'] as const).map((name,i)=><Go href={'/'+name} key={name}>
          <div className="md-art" style={{backgroundImage:'url(/rb/ads/'+(i?'coins':'tag')+'.webp)'}}/>
          <h3>For {name}</h3><p>{i?'Choose your placements and see what each part of your site earns.':'Set a budget, preview your creative and track every campaign.'}</p><ArrowUpRight/>
        </Go>)}</div>
      </section>
      <Showcase/>
      <section className="md-journey">
        <h2>From idea to first click<span>.</span></h2>
        <div className="md-road">
          <svg aria-hidden="true" viewBox="0 0 1000 140" preserveAspectRatio="none"><path d="M90 85 Q290 -30 460 65 T920 55" pathLength="1" strokeDasharray="1" fill="none" stroke="currentColor" strokeWidth="3"/></svg>
          {steps.map(([name,copy,icon,label,href])=><article key={name}>
            <div className="md-art" style={{backgroundImage:'url(/rb/ads/'+icon+'.webp)'}}/>
            <h3>{name}</h3><p>{copy}</p><Go href={href}>{label} <ArrowUpRight size={18}/></Go>
          </article>)}
        </div>
      </section>
      <Faq/>
    </main>
    <Footer doodles={<div className="md-friends" aria-hidden>{['ledger','sheet','folder','envelope','bubble','invoice','plant'].map((n,i)=><i key={n} style={{backgroundImage:'url(/rb/'+(i===6?'fig':'ads')+'/'+n+'.webp)', animationDelay:-i*.36+'s'}}/>)}</div>}/>
  </div>
}



