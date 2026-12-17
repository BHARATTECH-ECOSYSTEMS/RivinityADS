import localFont from "next/font/local";
import { SmoothScroll } from "@/decignal/components/v3/SmoothScroll";
import { Curtain } from "@/decignal/components/rb/Curtain";
import { Feel } from "@/decignal/components/rb/Feel";
import { Cloth } from "@/decignal/components/rb/Cloth";
import { Handoff } from "@/decignal/components/rb/Handoff";
import {Mini} from '@/decignal/components/rb/Felt'
import {Footer} from '@/components/reel/Footer'
import {siteFonts} from '@/components/reel/fonts'
import {Nav} from '@/decignal/components/rb/Nav'
import '@/components/reel/reel.css'
import '@/components/reel/site.css'
import "./v3.css";
import "./tokens.css";
import "./rb.css";
import "./rb-finish.css";
import "./rb-calm.css";
import "./rb-frame.css";
import "./rb-obj.css";
import "./rb-home.css";
import "./rb-fx-home.css";
import "./felt-home.css";
import "./rb-fx-about.css";
import "./rb-fx-contact.css";
import "./rivinity.css";

// v3 is its own root layout: no v1 sheet reaches it. The two families Krupal fixed: Bricolage Grotesque for
// display, numerals and labels; Figtree for running text.
const display = localFont({
  src: "../fonts/bricolage-grotesque-latin-opsz.woff2",
  variable: "--font-display",
  weight: "200 800",
  display: "swap",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});
const text = localFont({
  src: "../fonts/figtree-latin-wght.woff2",
  variable: "--font-text",
  weight: "300 900",
  display: "swap",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});


export default function V3Layout({children,home=false}:{children:React.ReactNode;home?:boolean}){
 return <div className={['v3',home?'v3-home':'v3-inner',display.variable,text.variable].join(' ')}>
 <a href="#main" className="v3-skip">Skip to content</a>
 <SmoothScroll/><Nav/>
 <main id="main" className="rb-main">{children}</main>
 <div className={'rl '+siteFonts}>
  <Footer doodles={home && (
   <div className="rl-nap__doodles" aria-hidden>
    {(["erp","sheet","docs","email","messaging","invoice","plant"] as const).map((p,i) =>
      <Mini key={p} p={p} i={i} seed="footer" />
    )}
   </div>
  )}/>
 </div>
 <Curtain/><Feel/><Cloth/><Handoff/>
 </div>
}