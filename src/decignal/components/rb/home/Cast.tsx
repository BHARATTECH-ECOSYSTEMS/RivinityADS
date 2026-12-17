import Link from "@/decignal/components/v3/Go"
import {aspect, Eyes, life, Mini, src, srcSet, type Piece} from "../Felt"
import {More, Title} from "../ui"
import {Scene} from "../Scene"
import {HOME} from "./content"

const cast = [
 ["sales",1.5,14,"#f0702e","Advertisers","Plan campaigns and set budgets","/advertisers"],
 ["procure",17.5,15,"#4259d8","Ad formats","Choose how your ads appear","/ad-formats"],
 ["finance",34.5,12,"#7a5cff","Earnings","See your publisher revenue","/publisher/earnings"],
 ["ops",49.5,15,"#13a673","Ads Manager","Track clicks and spend","/overview"],
 ["quality",66.5,12.5,"#e0a52a","Ad Tester","Preview your creative","/ad-tester"],
 ["service",81.5,14.5,"#e8487c","Publishers","Manage your ad space","/publishers"],
] as const

export function Beam(){
 return <div className="rb-beam hm-hero-beam" data-enter>
  <img className="rb-beam-strip" src="/rb/strip.webp" srcSet="/rb/strip-1x.webp 1440w, /rb/strip.webp 2880w" sizes="100vw" alt="" width="2880" height="760"/>
  {([["boxes",13.6,5.2],["coinstack",44.2,7],["papers",62.2,7],["spool",77.4,6]] as const).map(([p,x,w],i)=>
    <img className="rb-beam-prop" key={p} src={src(p)} srcSet={srcSet(p)} alt="" draggable={false} style={{["--x" as string]:x+"%",["--w" as string]:w+"%",["--i" as string]:i+3}}/>)}
  {cast.map(([p,x,w,c,label,hint,href],i)=>
    <Link className="rb-char" key={p} data-k={p} data-place={label} href={href} style={{...life(p,p),["--x" as string]:x+"%",["--w" as string]:w+"%",["--i" as string]:i,["--c" as string]:c}}>
      <span className="rb-char-body"><img src={src(p,true)} alt=""/><Eyes p={p}/></span>
      <span className="rb-char-hi" role="tooltip"><b>{label}</b><span>{hint}</span></span>
    </Link>)}
 </div>
}

export function Fig({p,i=0,name=""}:{p:Piece;i?:number;name?:string}){
 return <span className={"hm-fig "+name} style={{["--ar" as string]:aspect(p)}} aria-hidden><Mini p={p} i={i} seed={name+p}/></span>
}

export function FormatRing(){
 const S=HOME.sources
 const positions=[["erp",15,17],["sheet",85,17],["docs",12,72],["email",88,72],["messaging",50,93]] as const
 return <Scene kind="ring" label="hm-src-title" className="hm-src">
 <div className="fx-wrap hm-src-stage">
 <svg className="hm-src-loop" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
 <path d="M14 16 C 36 2, 64 2, 86 16 C 99 30, 99 54, 91 70 C 82 86, 66 93, 50 92 C 34 93, 18 86, 9 70 C 1 54, 1 30, 14 16 Z" pathLength="1"/>
 </svg>
 <div className="hm-src-copy"><Title id="hm-src-title" lines={S.headline}/><p className="rb-lede">Choose how your audience sees your ad.</p><More href="/ad-formats">{S.link}</More></div>
 <ul className="hm-src-list" aria-label="Ad formats">{S.items.map((item,i)=>{
 const [p,x,y]=positions[i]
 return <li key={item.id} style={{["--i" as string]:i,["--x" as string]:x,["--y" as string]:y}}><Fig p={p} i={i}/><span className="hm-src-words"><b>{item.name}</b><span>{item.text}</span></span></li>
 })}</ul>
 </div></Scene>
}

export function AudienceGround(){
 const scenes=[["forklift","rack","pallet"],["cnc","manufacturing","spool"],["ship","exports","papers"],["pump","equipment","gear"]] as const
 return <div className="hm-for-ground" aria-hidden>
 <div className="fx-panes hm-for-stands">{scenes.map((scene,i)=><div key={i} data-i={i} className="hm-for-stand">{scene.map((p,j)=><Fig key={p} p={p} i={j} name={"hm-for-f"+j}/>)}</div>)}</div>
 <img className="hm-for-grey" src="/rb/strip-grey.webp" alt=""/><img className="hm-for-colour" src="/rb/strip.webp" alt=""/>
 </div>
}
