import { Image as Picture, LayoutPanelTop, Bell, PanelsTopLeft, MessageCircle, ArrowRight, ArrowUpRight, Database, FileSpreadsheet, FileText, Mail, MessageSquare, ReceiptText, Truck, type LucideIcon } from "lucide-react";
import Link from "@/decignal/components/v3/Go";
import {CTA,HERO,HOME,HOW_PAGE,FUNCTIONS,LAUNCH,V3_ROAD,DESKS,audienceLinks} from "./content";
import {Mini} from "../Felt"
import { Scene, StepRail } from "../Scene";
import { tone } from "../tone";
import { More, Title } from "../ui";

import { Beam, Fig, FormatRing, AudienceGround } from "./Cast";
import { src } from "../Felt";
const ICON: Record<string, LucideIcon> = { native: Picture,banner:LayoutPanelTop,push:Bell,popunder:PanelsTopLeft,social:MessageCircle, erp: Database, sheet: FileSpreadsheet, sup: FileText, docs: FileText, mail: Mail, email: Mail, ext: MessageSquare, messaging: MessageSquare, invoice: ReceiptText, procure: Truck };
function Ico({ k, size = 18 }: { k: string; size?: number }) {
  const I = ICON[k] ?? FileText;
  return (
    <span className="hm-ico" aria-hidden>
      <I size={size} strokeWidth={1.6} />
    </span>
  );
}

/** 1. The headline and its one action over the beam, the six functions standing on it. Recedes as the desk rises
 *  over it. */
export function HomeHero() {
  return (
    <Scene kind="hero" label="rb-hero-title" className="hm-hero" bg="white">
      <div className="fx-wrap hm-hero-top">
        <Title as="h1" id="rb-hero-title" lines={HERO.headline} size="m" rise />
        <div className="hm-hero-side" data-enter>

          <p className="rb-lede">{HERO.audience}</p>
          <div className="rb-acts">
            <Link className="rb-btn" href={CTA.href} data-cta="hero">
              {CTA.primary}
              <ArrowRight aria-hidden size={16} strokeWidth={2} />
            </Link>
            <More href={HERO.secondaryHref}>{HERO.secondary}</More>
          </div>
        </div>
      </div>
      <Beam/>
    </Scene>
  );
}

/** 2. The three launch desks in one window. It opens from a slit as the frame lands; scrolling slides one desk out
 *  to the left and the next in from the right, the headline's first clause rolling with it. */
export function HomeDesk({felt=false}:{felt?:boolean}={}) {
  const E = HOME.evidence;
  return (
    <Scene kind="desk" steps={3} label="hm-desk-title" className="hm-desk" bg="tint" tone={felt?"#3a6bff":"#4259d8"}>
      <div className="fx-wrap hm-desk-top">
        <h2 id="hm-desk-title" className="rb-h2 rb-two hm-desk-title">
          <span className="sr-only">
            {DESKS.map((d) => d.lead).join(" ")} {E.headline[1]}
          </span>
          <span className="hm-roll" aria-hidden>
            {DESKS.map((d, i) => (
              <span key={d.code} data-i={i}>
                {d.lead}
              </span>
            ))}
          </span>
          <span aria-hidden>{E.headline[1].replace(/\.$/, "")}</span>
        </h2>
        <StepRail names={DESKS.map((d) => d.short)} />
      </div>
      <div className="fx-wrap hm-desk-win">
        <div className="fx-panes hm-desk-panes">
          {DESKS.map((d, i) => (
            <div key={d.code} className="hm-dk" data-i={i} style={{ ["--c" as string]: tone(FUNCTIONS[d.fn].tone) }}>
              <div className="hm-dk-bar">
                <span>
                  {d.code} {LAUNCH.find((a) => a.code === d.code)?.title}
                </span>
                <span className="hm-dk-lamp" title={HOME.exampleNote}>Illustrative example</span>
              </div>
              <div className="hm-dk-body">
                <div className="hm-dk-in">
                  <span className="hm-dk-k">{d.inK}</span>
                  <p>{d.inText}</p>
                </div>
                <div className="hm-dk-link">
                  {felt?<img alt="" src={src((["email","procure","invoice"] as const)[i])}/>:<Ico k={d.k} size={20} />}
                  <p>{d.linked}</p>
                </div>
                <ul className="hm-dk-team">
                  {d.team.map((t,j) => (
                    <li key={t.k} style={{ ["--p" as string]: t.p, ["--c" as string]: tone(FUNCTIONS[t.fn].tone) }}>
                      {felt && <img alt="" src={src(([["sales","ops","finance"],["procure","sales","ops"],["finance","ops","sales"]] as const)[i][j])}/>}
                      <span>
                        <b>{FUNCTIONS[t.fn].name}</b>
                        {t.doing}
                      </span>
                      <i aria-hidden />
                    </li>
                  ))}
                </ul>
                <div className="hm-dk-flag">
                  <span className="hm-dk-k">Decision</span>
                  <p>{d.flag}</p>
                </div>
                <div className="hm-dk-out">
                  <p className="hm-dk-k">{HOME.changes.outs}</p>
                  <ul>
                    {d.prepared.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  <div className="hm-dk-acts">
                    <span data-kind="go"><Link href={d.href}>{d.acts[0]}</Link></span>
                    <span><Link href={d.more}>{d.acts[1]}</Link></span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Scene>
  );
}

/** 3. Where work already arrives, one source at a time: the headline and the five sources down the side; the source
 *  in hand stands large on its own stage, and at its foot the one piece of work the five feed gathers one more linked
 *  source at each step. */
export function HomeSources({detail=false}:{detail?:boolean}={}) {
  if(!detail) return <FormatRing/>;
  const S = HOME.sources;
  return (
    <Scene kind="gather" steps={S.items.length} label="hm-src-title" className="hm-src" bg="ground">
      <div className="fx-wrap hm-src-grid">
        <div className="hm-src-copy">
          <Title id="hm-src-title" lines={S.headline} />
          <p className="rb-lede">{S.note}</p>
          <ol className="hm-src-tabs" aria-label="Ad formats">
            {S.items.map((it, i) => (
              <li key={it.id} data-i={i}>
                <button type="button" data-go={i}>
                  <Ico k={it.id} />
                  {it.name}
                </button>
              </li>
            ))}
          </ol>
          <More href={detail?"/ad-tester":"/ad-formats"}>{detail?"Open Ad Tester":S.link}</More>
        </div>
        <div className="hm-src-stage">
          <div className="fx-panes hm-src-panes">
            {S.items.map((it, i) => (
              <div key={it.id} data-i={i} className="hm-src-pane">
                <div className="hm-src-words">{detail && <Mini p={(["engineering","sales","docs","email","messaging"] as const)[i]} i={i} seed="format"/>}
                  <p className="hm-src-name">{it.name}</p>
                  <p className="hm-src-text">{it.text} {detail && "Best for "+it.bestFor.toLowerCase()+"."}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="hm-sink">
            <p>
              <b>{S.sink.k}</b> {S.sink.v}
            </p>
            <ul aria-label="Choose ad format">
              {S.items.map((it, i) => (
                <li key={it.id} data-i={i}>
                  <button type="button" aria-label={it.name} data-go={i}><Ico k={it.id} size={16} /></button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Scene>
  );
}

/** 4. The three launch workflows as a stack of files: the one in hand in front, the next ones' edges showing behind
 *  it; scrolling lifts the front file away and the next comes forward. The files fan up into the stack as the frame
 *  lands. */
export function HomeStart({felt=false}:{felt?:boolean}={}) {
  const S = HOME.start;
  return (
    <Scene kind="files" steps={3} label="hm-start-title" className="hm-start" bg="white">
      <div className="fx-wrap hm-start-grid">
        <div className="hm-start-copy">
          <Title id="hm-start-title" lines={S.headline} />
          <p className="rb-lede">{S.lede}</p>
          <StepRail names={LAUNCH.map((a) => a.title)} className="hm-start-rail" />
          <More href="/overview">{S.all}</More>
        </div>
        <div className="hm-files">
          {LAUNCH.map((a, i) => {
            const F = FUNCTIONS[a.function];
            return (
              <article key={a.code} className="hm-file" style={{ ["--i" as string]: i, ["--c" as string]: tone(F.tone) }}>
                <header className="hm-file-tab">
                  <span>{a.code}</span>
                  {F.name}
                </header>
                <div className="hm-file-body">
                  <h3 className="hm-file-h">{a.problemShort}</h3>
                  <dl className="hm-file-facts">
                    <div>
                      <dt>What you set</dt>
                      <dd>{a.inputs.slice(0, 4).join(", ")}</dd>
                    </div>
                    <div>
                      <dt>{S.output}</dt>
                      <dd>{a.outputs[0]}</dd>
                    </div>
                    <div>
                      <dt>{S.review}</dt>
                      <dd>{a.humanOwner}</dd>
                    </div>
                  </dl>
                  <div className="rb-acts hm-file-acts">
                    <Link className="rb-btn" href={a.href} data-cta="start-file">
                      Open {a.title}
                      <ArrowRight aria-hidden size={16} strokeWidth={2} />
                    </Link>
                    <More href={a.more}>{S.open}</More>
                  </div>
                </div>
                {felt && <div className="hm-file-stand" aria-hidden>
                 <Fig p={ (["sales","procure","finance"] as const)[i]} name="hm-file-fig"/>
                 <Fig p={ (["papers","boxes","coinstack"] as const)[i]} i={1} name="hm-file-prop"/>
                 <img className="hm-hedge" src="/rb/strip-1x.webp" alt=""/>
                </div>}
              </article>
            );
          })}
        </div>
      </div>
    </Scene>
  );
}

/** 5. Who it is for: the line rolls to the next kind of business at each step, its people step onto the beam and
 *  the beam takes colour as the frame is walked through. */
export function HomeFor() {
  const A = HOME.audience;

  return (
    <Scene kind="for" steps={4} label="hm-for-title" className="hm-for" bg="tint" tone="#9a7bff">
      <div className="fx-wrap hm-for-copy">
        <h2 id="hm-for-title" className="hm-for-h">
          <span className="sr-only">
            {A.for} {A.wheel.join(", ")}
          </span>
          <span aria-hidden className="hm-roll hm-for-roll">
            {A.wheel.map((w, i) => (
              <span key={w} data-i={i}>
                {A.for} <em>{w.toLowerCase()}</em>
              </span>
            ))}
          </span>
        </h2>
        <p className="rb-lede">{A.line}</p>
        <ul className="hm-for-links">
          {audienceLinks.map(([name,href], i) => {
            
            return (
              <li key={name} data-i={i}>
                <Link href={href}>
                  {name}
                  <ArrowUpRight aria-hidden size={15} strokeWidth={1.75} />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <AudienceGround/>
    </Scene>
  );
}

/** what each step looks like on the desk, as a small working screen (11-23 final brief: real visuals, not text
 *  plus characters). Illustrative records, generic codes only. */
const RUN_SRC = [{p:"erp",k:"Website",v:"City running journal"},{p:"sheet",k:"Page",v:"Training guides"},{p:"mail",k:"Position",v:"After the first paragraph"}]
const RUN_RULES=["Use the correct placement ID","Load the tag once per slot","Check the ad fits at every screen width"]
function RunUI({ i }: { i: number }) {
  if (i === 0)
    return (
      <div className="hm-ui" data-k="link">
        <ul className="hm-ui-src">
          {RUN_SRC.map((r, j) => (
            <li key={r.k} style={{ ["--j" as string]: j }}>
              <Ico k={r.p} size={20} />
              <span>
                <b>{r.k}</b>
                {r.v}
              </span>
            </li>
          ))}
        </ul>
        <div className="hm-ui-rec">
          <b>Native placement</b>
          <span>Inside the article feed</span>
        </div>
      </div>
    );
  if (i === 1)
    return (
      <div className="hm-ui" data-k="rules">
        <div className="hm-ui-card">
          <p className="hm-ui-h">
            <b>Placement check</b>
            <span>Preview</span>
          </p>
          <ol>
            {RUN_RULES.map((r, j) => (
              <li key={r} style={{ ["--j" as string]: j }}>
                {r}
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  return (
    <div className="hm-ui" data-k="route">
      <div className="hm-ui-lane" data-go="on">
        <b>Impressions</b>
        <span>12,000 across two placements</span>
      </div>
      <div className="hm-ui-lane" data-go="person">
        <b>Earnings</b>
        <span>₹840 in the selected week</span>
      </div>
    </div>
  );
}

/** 6. What changes (after Hirepath's how it works): the three steps listed, the one in hand open; the stage beside
 *  it is wiped open as the frame lands and its figure is swapped at each step, the old one lifted out. */
export function HomeChanges({publisher=false}:{publisher?:boolean}={}) {
  const C = HOME.changes;
  return (
    <Scene kind="run" steps={3} label="hm-run-title" className="hm-run" bg="ground">
      <div className="fx-wrap hm-run-grid">
        <div className="hm-run-copy">
          <Title id="hm-run-title" lines={C.headline} />
          <ol className="hm-run-list">
            {C.steps.map((s, i) => (
              <li key={s.k} data-i={i} style={{ ["--c" as string]: tone(C.tones[i]) }}>
                <button type="button" data-go={i}>
                  {s.k}
                </button>
                <div className="hm-run-more">
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <More href={publisher?"/publisher/placements":"/publishers"}>{publisher?"Open placements":C.link}</More>
        </div>
        <div className="hm-run-stage" aria-hidden>
          <div className="fx-panes hm-run-scenes">
            {C.steps.map((s, i) => (
              <div key={s.k} data-i={i} className="hm-run-scene">
                {publisher?<RunUI i={i} />:<>
                <p className="hm-run-word">{["Website","Preview","Earnings"][i]}</p>
                <Fig p={ (["invoice","quality","ops"] as const)[i]} name="hm-run-fig"/>
                <Fig p={ (["papers","coinstack","boxes"] as const)[i]} name="hm-run-prop" i={1}/>
                </>}
                <p className="hm-run-foot">{C.feet[i]}</p>
              </div>
            ))}
          </div>
          {!publisher && <img className="hm-hedge" src="/rb/strip-1x.webp" alt=""/>}
        </div>
      </div>
    </Scene>
  );
}

/** 7. How a workflow starts: one stitched track across the frame that sews itself in as the frame lands, each stage's
 *  figure hopping onto its stop as the stitch passes. Phones walk the three stops one at a time. */
export function HomeStages() {
  const S = HOME.start2;
  const L = HOW_PAGE.hero.lengths;
  return (
    <Scene kind="track" phone={3} label="hm-stg-title" className="hm-stg" bg="tint" ground tone="#f2b418">
      <div className="fx-wrap hm-stg-head">
        <Title id="hm-stg-title" lines={S.headline} />
        <p className="rb-lede">{HOW_PAGE.stages.lede}</p>
      </div>
      <div className="fx-wrap hm-stg-track">
        <span className="hm-stg-stitch" aria-hidden />
        <ol className="fx-panes hm-stg-list">
          {V3_ROAD.stops.map((s, i) => (
            <li key={s.place} data-i={i} style={{ ["--i" as string]: i }}>
              <Fig name="hm-stg-fig" p={ (["sheet","equipment","manufacturing"] as const)[i]} i={i}/>
              <p className="hm-stg-len">{L[i]}</p>
              <h3 className="rb-h3">{s.title}</h3>
              <p className="hm-stg-text">{s.text}</p>
              <p className="hm-stg-out">
                <b>{s.out.label}</b> {s.out.text}
              </p>
            </li>
          ))}
        </ol>
      </div>
      <div className="fx-wrap hm-stg-foot">
        <More href="/overview">{S.link}</More>
      </div>
    </Scene>
  );
}
