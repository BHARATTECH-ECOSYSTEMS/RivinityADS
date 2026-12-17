'use client'

import {useRef,useState} from 'react'
import Link from 'next/link'
import {ArrowUpRight,ArrowDown,ArrowUp,Menu,X,Plus,AudioLines,MapPin,Check} from 'lucide-react'
import {useOrbit} from './useOrbit'

const nav=[['Advertisers','/advertisers'],['Publishers','/publishers'],['Ad formats','/ad-formats'],['How it works','#how']]
const scenes=[
 ['Audience','Choose a market.','A campaign starts with a location. Pick a city to see how the same creative can speak directly to a local audience.','Campaign settings','/campaigns/new'],
 ['Creative','Test the fit.','A banner needs a concise headline. A native ad sits alongside an article. A push notification reaches readers who opted in. Preview each format.','Open Ad Tester','/ad-tester'],
 ['Publisher','Choose the space.','Publishers register a site, select an available format and place its tag. Review the selected placement before adding it to a page.','Manage placements','/publisher/placements']
]
const formats=['Banner','Native','Push']
const cities=['London','Mumbai','Tokyo']
const money=(n:number)=>'₹'+n.toLocaleString('en-IN')
const faq=[
 ['Can I advertise and publish?','Yes. Use Ads Manager to run campaigns and the publisher console to manage your websites, placements and earnings.'],
 ['How can I check an ad before launch?','Open Ad Tester to preview your image, copy and destination together. You can revise the creative before submitting it for review.'],
 ['Where can I see what a placement earns?','Open Earnings in the publisher console. Compare results by date and placement to see which parts of your site generate revenue.'],
 ['What happens after I submit a campaign?','Your campaign goes into review. Check its status in Ads Manager and make sure your budget and schedule are ready for delivery.']
]


function Report(){
 const [metric,setMetric]=useState(0)
 const sets=[[1800,2400,2100,3300,2840,3000,3200],[30,48,33,58,43,51,63]]
 const values=sets[metric]
 return <div className="o-demo"><small>Example report · 7 days</small>
 <div className="o-visual"><div className="o-bars">
 <strong aria-live="polite">{values.reduce((a,b)=>a+b,0).toLocaleString('en-US')}</strong>
 <div>{values.map((v,i)=><i key={i} title={String(v)} style={{height:v/Math.max(...values)*100+'%'}}><small>{'MTWTFSS'[i]}</small></i>)}</div>
 </div></div>
 <div className="o-tabs">{['Impressions','Clicks'].map((n,i)=><button key={n} aria-pressed={i===metric} onClick={()=>setMetric(i)}>{n}</button>)}</div>
 </div>
}
export default function Orbit(){
 const root=useRef<HTMLDivElement>(null)
 const [open,toggle]=useState(false)
 const [daily,setDaily]=useState(750)
 const [city,setCity]=useState(1)
 const [format,setFormat]=useState(0)
 const [income,setIncome]=useState(0)
 useOrbit(root)
 function jump(i:number){
  const g=root.current!.querySelector<HTMLElement>('.o-gallery')!
  window.scrollTo({top:scrollY+g.getBoundingClientRect().top+i*(g.offsetHeight-g.firstElementChild!.clientHeight)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 return <div ref={root} className="orbit" id="top">
  <header className="o-hero">
   <div className="o-sky"><div/></div>
   <nav onKeyDown={e=>{if(e.key==='Escape')toggle(false)}}>
    <Link href="/" className="o-brand"><AudioLines strokeWidth={3.5}/>RivinityADS</Link>
    <div className="o-links" data-open={open}>{nav.map(([name,url])=><Link key={name} onClick={()=>toggle(false)} href={url}>{name}</Link>)}</div>
    <div className="o-account"><Link href="/login">Log in</Link><Link className="o-btn" href="/signup">Get started <ArrowUpRight/></Link><button aria-label="Menu" aria-expanded={open} onClick={()=>toggle(!open)}>{open?<X/>:<Menu/>}</button></div>
   </nav>
   <div className="o-copy">
    <h1>Get seen. <em>Get paid.</em></h1>
    <p>Launch targeted campaigns and earn from your website with RivinityADS.</p>
    <Link className="o-btn" href="/overview">Launch campaign <ArrowUpRight/></Link>
   </div>
   <a className="o-scroll" href="#meet"><ArrowDown/> Follow a campaign</a>
  </header>
  <main>

   <section id="meet" className="o-chapter o-budget">
    <div><small>01 / Campaign planning</small><h2>One week.<br/><em>One budget.</em></h2>
    <p>Start with a simple goal. Bring more visitors to a landing page over seven days. Set a daily limit and see what that means for the week.</p>
    <Link href="/advertisers">For advertisers <ArrowUpRight/></Link></div>
    <div className="o-ledger">
     <label htmlFor="spend">Daily budget <strong>{money(daily)}</strong></label>
     <input id="spend" type="range" min="100" max="5000" step="50" value={daily} onChange={e=>setDaily(Number(e.target.value))}/>
     <div><span>₹100</span><span>₹5,000</span></div>
     <small>7-day spending limit</small><output>{money(daily*7)}</output>
     <p>Interactive example. No campaign will be submitted.</p>
    </div>
   </section>
   <section className="o-gallery" id="how" data-active="0"><div className="o-stage">
    {scenes.map(([name,title,desc,label,url],i)=><article key={title} className="o-slide">
      <div><small>0{i+2} / {name}</small><h2>{title}</h2><p>{desc}</p><Link className="o-btn" href={url}>{label}<ArrowUpRight/></Link></div>
      <div className="o-demo">
       <small>{['Campaign location','Creative preview','Placement details'][i]}</small>
       <div className="o-visual">
       {i===0?<div className="o-radar"><span key={city} style={{left:[31,55,69][city]+'%',top:[30,54,34][city]+'%'}}><MapPin/>{cities[city]}</span></div>:i===1?
       <div className="o-paper" data-type={format}><b>City Journal</b><hr/><i/><i/><i/><i/><i/><i/><div key={format}><AudioLines/>{['Explore '+cities[city],'A local guide to '+cities[city],'New in '+cities[city]][format]}<ArrowUpRight size={18}/></div></div>:
       <dl className="o-list">{[['Website','City Journal'],['Format',formats[format]],['Placement',['Article header','In-feed','Opt-in notification'][format]],['Audience',cities[city]]].map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
       </div>
       {i<2?<div className="o-tabs">{(i===0?cities:formats).map((n,j)=><button key={n} aria-pressed={j===(i===0?city:format)} onClick={()=>i===0?setCity(j):setFormat(j)}>{n}</button>)}</div>:<button onClick={()=>jump(1)}>← Change format</button>}
      </div>
    </article>)}
    <div className="o-index">{scenes.map(([n],i)=><button aria-label={n} onClick={()=>jump(i)} key={n}/>)}</div>
   </div></section>
   <section className="o-process">
    <small>05 / Campaign review</small><h2>Before it <em>goes live.</em></h2>
    <p>{formats[format]} · {cities[city]} · {money(daily)} per day · 7 days</p>
    <div className="o-path">
     <svg viewBox="0 0 900 90" preserveAspectRatio="none" aria-hidden><path d="M0 49 Q120 -28 260 46 T540 44 T900 42" fill="none" stroke="currentColor" strokeWidth="3"/></svg>
     {['Check the brief','Submit the ad','Confirm approval'].map((v,i)=><div key={v} className="o-step"><b>{i===2?<Check/>:'0'+(i+1)}</b><h3>{v}</h3><p>{['Check the market and daily limit against your plan.','Review the final headline, image and destination link together.','Check the review status in Ads Manager before delivery begins.'][i]}</p></div>)}
    </div>
   </section>

   <section className="o-delivery">
    <small>06 / Ad delivery</small>
    <h2>From a page view<br/>to <em>an impression.</em></h2>
    <p>A reader in {cities[city]} {format===2?'opts in to notifications':'opens City Journal'}. The publisher requests an ad. When your campaign is eligible and selected, RivinityADS serves the {formats[format].toLowerCase()} creative.</p>
    <div className="o-deck">{['Ad request','Audience match','Ad served'].map((name,i)=><div key={name} className="o-card"><small>0{i+1}</small><h3>{name}</h3><p>{['City Journal',cities[city],formats[format]][i]}</p></div>)}</div>
   </section>
   <section className="o-chapter o-results">
    <div><small>07 / Advertiser reporting</small><h2>See what <em>clicked.</em></h2>
    <p>In this example, 18,640 impressions led to 326 clicks. That’s a 1.75% click-through rate. Compare the daily totals to see when interest peaked.</p>
    <Link href="/overview">View Ads Manager <ArrowUpRight/></Link></div>
    <Report/>
   </section>
   <section className="o-chapter o-income">
    <div><small>08 / Publisher earnings</small><h2>The other side <em>of the ad.</em></h2>
    <p>For City Journal, every placement has its own return. Compare earnings by format before deciding where to reserve space in the next issue.</p>
    <Link href="/publisher/earnings">View publisher earnings <ArrowUpRight/></Link></div>
    <div className="o-ledger"><small>Sample earnings · City Journal</small>
     <output key={income}>{money([2460,1240,910,310][income])}</output>
     <div className="o-tabs">{['All',...formats].map((n,i)=><button key={n} aria-pressed={income===i} onClick={()=>setIncome(i)}>{n}</button>)}</div>
     <p>Illustrative publisher totals across all campaigns for the week.</p></div>
   </section>
   <section className="o-faq"><h2>Common <em>questions.</em></h2>
    <div>{faq.map(([q,a])=><details key={q} name="answers"><summary>{q}<Plus/></summary><p>{a}</p></details>)}</div>
   </section>
  </main>
  <footer className="o-close">
    <h2>Start your <em>campaign.</em></h2>
    <Link className="o-btn" href="/overview">Launch campaign <ArrowUpRight/></Link>
    <div className="o-word">RivinityADS</div>
    <div className="o-bottom"><span>© 2026 RivinityADS</span><Link href="/publishers">Publishers</Link><Link href="/contact">Contact</Link><Link href="/support">Support</Link><a href="#top" aria-label="Back to top"><ArrowUp/></a></div>
  </footer>
 </div>
}
