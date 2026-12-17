'use client'

import { useEffect, useRef, useState } from 'react'
import { formatsPage as D, type FormatId } from '@/data/site'
import { useReveal } from '@/components/reel/kit'
import { Cta } from '@/components/reel/Cta'
import { SiteShell } from '@/components/reel/SiteShell'
import { WireSite } from './WireSite'
import { Sizes } from './Sizes'
import { Mark, Marked } from '@/components/reel/Mark'

export function FormatsPage() {
  const list = useRef<HTMLDivElement>(null)
  const head = useReveal<HTMLDivElement>({ selector: '.rl-rv', stagger: 0.1 })
  const table = useReveal<HTMLDivElement>({ y: 40 })
  const [active, setActive] = useState<FormatId>('banner')
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')

  // the row in the middle of the screen picks the format on the stage
  useEffect(() => {
    const el = list.current
    if (!el) return
    const rows = Array.from(el.querySelectorAll<HTMLElement>('.rl-row'))
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive((e.target as HTMLElement).dataset.id as FormatId)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    rows.forEach((r) => io.observe(r))
    return () => io.disconnect()
  }, [])

  const cur = D.formats.find((f) => f.id === active)!
  return (
    <SiteShell>
      <section className="rl-fhead" ref={head}>
        <div>
          <h1 className="rl-hero__title rl-fhead__title">
            <span className="rl-hero__line">{D.title[0]}</span>
            <span className="rl-hero__line">
              <Marked>{D.title[1]}</Marked>
            </span>
          </h1>
          <p className="rl-phero__body rl-rv">{D.body}</p>
        </div>
        <div className="rl-fhead__fan" aria-hidden="true">
          <WireSite device="mobile" show={['push', 'banner']} />
          <WireSite device="mobile" show={['native', 'social']} />
          <WireSite device="mobile" show={['display', 'banner']} />
        </div>
      </section>

      <section className="rl-services rl-fstage" aria-label="Formats on a page">
        <div className="rl-feat">
          <div className="rl-rows" ref={list}>
            {D.formats.map((f, i) => (
              <button
                key={f.id}
                type="button"
                data-id={f.id}
                className={`rl-row rl-frow${active === f.id ? ' is-hot' : ''}`}
                aria-pressed={active === f.id}
                onClick={() => setActive(f.id)}
                onPointerEnter={() => setActive(f.id)}
              >
                <span className="rl-row__n rl-fig">{String(i + 1).padStart(2, '0')}</span>
                <span className="rl-row__name">
                  <span className="rl-row__title">{f.name}</span>
                  <span className="rl-row__sub">{f.where}</span>
                </span>
                <span className="rl-row__body">
                  <span className="rl-row__inner">
                    <span>{f.description}</span>
                    <span className="rl-row__tags">
                      <span className="rl-tag rl-tag--lime">Best for {f.bestFor.toLowerCase()}</span>
                    </span>
                    <span className="rl-frow__mini">
                      <WireSite device="mobile" show={[f.id]} />
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </div>

          <aside className="rl-stage rl-fstage__stage" style={{ ['--tint' as string]: '#e9ecdc' }}>
            <div className="rl-stage__head">
              <span className="rl-stage__title">{cur.name}</span>
              <div className="rl-seg" role="group" aria-label="Preview device">
                {(['desktop', 'mobile'] as const).map((d) => (
                  <button key={d} type="button" aria-pressed={device === d} className={device === d ? 'is-on' : ''} onClick={() => setDevice(d)}>
                    {d === 'desktop' ? 'Desktop' : 'Phone'}
                  </button>
                ))}
              </div>
            </div>
            <div className={`rl-fstage__view rl-fstage__view--${device}`} aria-label={`${cur.name} shown on a ${device === 'desktop' ? 'desktop' : 'phone'} page`}>
              <WireSite device={device} show={[active]} />
            </div>
            <p className="rl-fstage__cap">
              {cur.where}. Best for {cur.bestFor.toLowerCase()}.
            </p>
          </aside>
        </div>
      </section>

      <Sizes />

      <section className="rl-ftable" aria-labelledby="rl-ftable-h">
        <div ref={table}>
          <h2 id="rl-ftable-h" className="rl-h2">
            <Marked kind="squiggle">Side by side</Marked>
          </h2>
          <div className="rl-ftable__wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Format</th>
                  <th scope="col">Where it shows</th>
                  <th scope="col">Best for</th>
                  <th scope="col">What it is</th>
                </tr>
              </thead>
              <tbody>
                {D.formats.map((f) => (
                  <tr key={f.id}>
                    <th scope="row">{f.name}</th>
                    <td>{f.where}</td>
                    <td>{f.bestFor}</td>
                    <td>{f.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <Cta data={D.cta} band={false} />
    </SiteShell>
  )
}
