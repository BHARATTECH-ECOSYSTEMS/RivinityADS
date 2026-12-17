import { ArrowUpRight, Send, Mail, CalendarCheck, ClipboardCheck, type LucideIcon } from 'lucide-react'
import Link from '../v3/Go'
import { Scene } from './Scene'
import { tone } from './tone'
import { Btn, More, Title } from './ui'
import { Mini } from './Felt'
import { pages, C, CTA, V3_ABOUT_FAQ, V3_ABOUT_CLOSE } from './sections-data'
export function AboutHero({ page }: { page: keyof typeof pages }) {
  const H = {
    ...pages[page],
    glanceAria: 'Quick links',
    glance: pages[page].links.map(([label, note, href], i) => ({
      label,
      note,
      href,
      tone: ['cobalt', 'tangerine', 'violet', 'emerald'][i],
      value: (['engineering', 'sales', 'finance', 'leadership'] as const)[i],
    })),
  }
  return (
    <Scene kind="about-hero" label="au-hero-title" className="au-hero" bg="white">
      <div className="fx-wrap au-hero-grid">
        <div className="au-hero-copy">
          <Title as="h1" id="au-hero-title" lines={H.lines} size="m" rise />
          <p className="rb-lede">{H.lede}</p>
          <div className="rb-acts">
            <Btn href={H.cta.href} cta="about-hero">
              {H.cta.label}
            </Btn>
            <More href={H.quiet.href}>{H.quiet.label}</More>
          </div>
        </div>
        <ul className="au-facts" aria-label={H.glanceAria}>
          {H.glance.map((g, i) => (
            <li key={g.label} style={{ ['--i' as string]: i, ['--c' as string]: tone(g.tone) }}>
              <Link href={g.href}>
                <span className="au-fact-n">
                  <Mini p={g.value} seed={page} i={i} lazy={false} />
                </span>
                <span className="au-fact-l">{g.label}</span>
                <span className="au-fact-note">{g.note}</span>
                <ArrowUpRight className="au-fact-arrow" aria-hidden size={18} strokeWidth={1.5} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {/* the plant the work runs through: assembly, test and quality on one line (mfg about render) */}
    </Scene>
  )
}

export function AboutFaq() {
  const F = V3_ABOUT_FAQ
  const N = V3_ABOUT_CLOSE.next
  return (
    <Scene kind="chat" label="au-faq-title" className="au-faq" bg="white">
      <div className="fx-wrap au-faq-grid">
        <div className="au-faq-side">
          <Title id="au-faq-title" lines={F.lines} />
          <div className="au-next">
            <p className="au-who-h">{N.title}</p>
            <ol>
              {N.steps.map((s, i) => (
                <li key={s.t} style={{ ['--i' as string]: i }}>
                  {s.t}
                </li>
              ))}
            </ol>
          </div>
          <dl className="au-facts-row">
            {F.facts.map((x) => (
              <div key={x.k}>
                <dt>{x.k}</dt>
                <dd>{x.v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="au-chat">
          {F.items.map((f, i) => (
            <details
              key={f.q}
              name="au-faq"
              open={i === 0}
              style={{ ['--i' as string]: i, ['--c' as string]: tone(f.tone) }}
            >
              <summary>
                <span>{f.q}</span>
                <i aria-hidden />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
          <p className="au-help">
            <b>{F.help.title}</b> {F.help.text} <More href={CTA.href}>{F.help.link}</More>
          </p>
        </div>
      </div>
    </Scene>
  )
}
const CN_ICON: LucideIcon[] = [Send, Mail, CalendarCheck, ClipboardCheck]

export function ContactNext() {
  const N = C.next
  const facts = N.facts
  return (
    <Scene kind="road" steps={N.steps.length} label="ct-n-title" className="ct-n" bg="tint" tone="#f0702e">
      <div className="fx-wrap ct-n-head">
        <Title id="ct-n-title" lines={N.lines} />
        <dl className="ct-n-facts" aria-label={N.ledger}>
          {facts.map((x) => (
            <div key={x.k}>
              <dt>{x.k}</dt>
              <dd>{x.v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="fx-wrap ct-road">
        <span className="ct-road-line" aria-hidden>
          <i />
        </span>
        <span className="ct-env" aria-hidden>
          <Mail size={20} strokeWidth={1.6} />
        </span>
        <ol className="ct-stops">
          {N.steps.map((s, i) => (
            <li key={s.t} data-i={i} style={{ ['--i' as string]: i }}>
              <button type="button" data-go={i}>
                <span className="ct-fig" aria-hidden>
                  {(() => {
                    const I = CN_ICON[i] ?? Send
                    return <I size={22} strokeWidth={1.6} />
                  })()}
                </span>
                <span className="ct-dot" aria-hidden />
                <span className="ct-t">{s.t}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="fx-wrap fx-panes ct-n-say">
        {N.steps.map((s, i) => (
          <p key={s.t} data-i={i}>
            {s.detail}
          </p>
        ))}
      </div>
    </Scene>
  )
}
