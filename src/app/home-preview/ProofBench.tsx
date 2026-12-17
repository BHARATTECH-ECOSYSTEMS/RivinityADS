'use client'

import { useState } from 'react'
import s from './bench.module.css'

const formats = [
  { id: 'display', label: 'Display', context: 'A dedicated visual placement on a publisher’s page.' },
  { id: 'banner', label: 'Banner', context: 'A wide placement above or between blocks of content.' },
  { id: 'native', label: 'Native', context: 'A sponsored placement styled to sit within a feed.' },
] as const

function FormatIcon({ id }: { id: (typeof formats)[number]['id'] }) {
  return <svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.25">
    {id === 'banner' && <rect x="2" y="6" width="16" height="8" rx="1"/>}
    {id === 'display' && <rect x="4" y="3" width="12" height="14" rx="1"/>}
    {id === 'native' && <><rect x="3" y="4" width="14" height="12" rx="1"/><path d="M6 8h8m-8 4h5"/></>}
  </svg>
}

export default function Placement() {
  const [index, setIndex] = useState(0)
  const format = formats[index]

  return <div className={s.demo}>
    <div className={s.art} data-format={format.id} aria-hidden="true">
      <div className={s.folds}>
        <i/><i/><i/>
      </div>
      <span className={s.inscription}>PLACEMENT STUDY<span>R / 01</span></span>
      <div className={s.cut}>
        <svg className={s.registration} viewBox="0 0 34 34" width="34" height="34" aria-hidden="true">
          <path d="M17 2v30M2 17h30" stroke="currentColor" strokeWidth="1"/>
          <circle cx="17" cy="17" r="9" fill="none" stroke="currentColor" strokeWidth="1"/>
        </svg>
        <div className={s.slot}>
          <div className={s.creative} key={format.id}>
            <span className={s.sample}>SAMPLE AD</span>
            <span className={s.slogan}><b>Make</b><em>room.</em></span>
            <span className={s.folio}>R/01</span>
          </div>
        </div>
      </div>
      <svg className={s.gesture} viewBox="0 0 112 110" fill="none">
        <path pathLength="1" d="M4 103C26 109 52 97 62 78C74 57 65 36 91 22M74 25C81 23 91 23 101 16C99 27 97 37 95 44"/>
      </svg>
    </div>
    <div className={s.demoTray}>
      <div className={s.controls} role="group" aria-label="Preview ad format">
        {formats.map((item, i) => <button key={item.id} type="button" aria-pressed={i === index}
          onClick={() => setIndex(i)}><FormatIcon id={item.id}/>{item.label}</button>)}
      </div>
      <p className={s.context} aria-live="polite" aria-atomic="true">{format.context}</p>
    </div>
  </div>
}
