import { Mini } from "./Felt";
import { Fragment } from "react";
import { ArrowRight } from "lucide-react";
import Link from "@/decignal/components/v3/Go";
import { CTA } from './home/content'
import { reelFooter, reelNav } from '@/data/reel'

const FINAL = {
  headline: ['Put your next', 'ad to work'],
  sub: 'Start with an audience and a budget. Preview your ad in its placement before you submit the campaign for review.',
}
const V3_COVER = {
  positioning: reelFooter.line,
  copyright: reelFooter.copyright,
  explore: {title:'Explore',links:reelNav.links},
  industries: {title:'Publishers',links:[
    {href:'/publisher',label:'Publisher console'},
    {href:'/publisher/websites',label:'Websites'},
    {href:'/publisher/placements',label:'Placements'},
    {href:'/publisher/earnings',label:'Earnings'},
  ]},
  functions: [
    {key:'overview',name:'Ads Manager',href:'/overview'},
    {key:'new',name:'Create campaign',href:'/campaigns/new'},
    {key:'test',name:'Ad Tester',href:'/ad-tester'},
    {key:'reports',name:'Campaign reports',href:'/overview?view=campaigns'},
  ],
  company: {title:'Account',links:[reelNav.login,{label:'Sign up',href:'/signup'},{label:'Reset password',href:'/forgot-password'}]},
};

/** The footer, as two panels on the ground: the closing line set as large as the window allows (ink, then red)
 *  with its one action over the plant floor, and the index: the positioning and the pages. */
export function Footer({ close = true, lines = FINAL.headline, sub = FINAL.sub, href = CTA.href }: { close?: boolean; cast?: boolean; lines?: readonly string[]; sub?: string; href?: string }) {
  const C = V3_COVER;
  return (
    <footer className="rb-foot">
      {close ? (
        <section className="rb-foot-close" aria-label={lines.join(" ")}>
          <p className="rb-foot-big" aria-hidden data-press="">
            {lines.map((l, i) => (
              <span key={i} data-u="up" style={{ ["--d" as string]: `${i * 120}ms` }}>
                {Array.from(l.replace(/\.$/, "")).map((ch, c) => (
                  <span key={c} className="rb-ch">
                    {ch}
                  </span>
                ))}
              </span>
            ))}
          </p>
          <div className="rb-wrap rb-foot-act">
            <p className="rb-lede">{sub}</p>
            <Link className="rb-btn" href={href} data-cta="footer">
              {CTA.primary}
              <ArrowRight aria-hidden size={16} strokeWidth={2} />
            </Link>
          </div>
        <div className="rb-foot-pair" data-u="cast" aria-hidden>{(["invoice","plant"] as const).map((p,i)=><Mini key={p} p={p} i={i} seed="pair"/>)}</div>
        </section>
      ) : null}
      <div className="rb-foot-index">
        <div className="rb-foot-brand">
          <div className="rb-foot-crowd" aria-hidden>{(["erp","sheet","docs","email","messaging"] as const).map((p,i)=><Mini key={p} p={p} i={i} seed="crowd"/>)}</div>
          <p>{C.positioning}</p>
          <Link className="rb-btn" href={CTA.href} data-cta="footer-index">
            {CTA.primary}
          </Link>
        </div>
        <div className="rb-foot-cols">
          <div>
            <p className="rb-foot-h">{C.explore.title}</p>
            <ul>
              {C.explore.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="rb-roll-a"><Roll t={l.label} /></Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="rb-foot-h">{C.industries.title}</p>
            <ul>
              {C.industries.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="rb-roll-a"><Roll t={l.label} /></Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="rb-foot-h">Advertisers</p>
            <ul>
              {C.functions.map((f) => (
                <li key={f.key}>
                  <Link href={f.href} className="rb-roll-a"><Roll t={f.name} /></Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="rb-foot-h">{C.company.title}</p>
            <ul>
              {C.company.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="rb-roll-a"><Roll t={l.label} /></Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="rb-foot-base">
        <span>{C.copyright}</span>
        <span className="rb-foot-name rb-roll-a"><Roll t="RivinityADS" /></span>
        <span className="rb-foot-legal">
          <Link href="/overview?view=support">Support</Link>
          <Link href="/contact">Contact</Link>
        </span>
      </div>
    </footer>
  );
}

/** Footer hover (after Qora, 11-23): the letters roll up one after another and the same word rolls in under them.
 *  Assistive tech reads the hidden word once; the letters are presentation. */
function Roll({ t }: { t: string }) {
  let n = 0;
  return (
    <span className="rb-roll">
      <span className="rb-roll-sr">{t}</span>
      {t.split(" ").map((w, k, all) => (
        <Fragment key={k}>
          <span className="rb-roll-w" aria-hidden>
            {Array.from(w).map((c, i) => (
              <span key={i} style={{ ["--i" as string]: n++ }}>
                {c}
              </span>
            ))}
          </span>
          {k < all.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}
