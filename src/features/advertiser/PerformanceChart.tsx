'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { BarChart3, Grip, LineChart } from 'lucide-react'
import { format, sum, type Metric, type Stats } from './managerData'

const chartMetrics: Metric[] = ['Impressions', 'Clicks', 'Spend', 'Conversions']
type Mode = 'dots' | 'bars' | 'line'
const modes: [Mode, string, typeof Grip][] = [
  ['dots', 'Dot view', Grip],
  ['bars', 'Bar view', BarChart3],
  ['line', 'Line view', LineChart],
]

// Drawing area, in SVG units. The dot field has 16 rows and one column per ~10 CSS pixels of width,
// so dots keep their spacing from a phone to a wide screen.
const W = 900
const H = 170
const ROWS = 16
const ROW_PITCH = (H - 10) / ROWS

export const dateLabel = (daysAgo: number) => {
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Value at a fractional day index, read straight off the line between the two measured days. */
function valueAt(values: number[], t: number) {
  const i = Math.min(values.length - 2, Math.floor(t))
  const f = t - i
  return values[i] * (1 - f) + values[i + 1] * f
}

export function PerformanceChart({ daily }: { daily: Stats[] }) {
  const [metric, pick] = useState<Metric>('Impressions')
  const [mode, setMode] = useState<Mode>('dots')
  const [hover, highlight] = useState<number | null>(null)
  const plot = useRef<HTMLDivElement>(null)
  const [cols, setCols] = useState(90)
  useEffect(() => {
    const el = plot.current
    if (!el) return
    const fit = () => setCols(Math.max(24, Math.min(120, Math.round(el.clientWidth / 10))))
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const total = sum(daily)
  const values = daily.map((d) => d[metric])
  const max = Math.max(1, ...values) * 1.08
  const n = daily.length
  const xOf = (i: number) => (i * W) / (n - 1)

  // The dot field (about 1,500 points) is worked out once per metric/range, not on every hover. Each point is a
  // zero-length stroke with a round cap, so dots stay round however the chart is stretched.
  const dots = useMemo(() => {
    const vals = daily.map((d) => d[metric])
    const top = Math.max(1, ...vals) * 1.08
    const out: { x: number; y: number; on: boolean }[] = []
    const pitch = W / cols
    for (let c = 0; c < cols; c++) {
      const v = vals.length > 1 ? valueAt(vals, (c / (cols - 1)) * (vals.length - 1)) : vals[0]
      const filled = Math.round((v / top) * ROWS)
      for (let r = 0; r < ROWS; r++) out.push({ x: c * pitch + pitch / 2, y: H - 5 - r * ROW_PITCH - ROW_PITCH / 2, on: r < filled })
    }
    return out
  }, [daily, metric, cols])

  const path = values.reduce((line, v, i) => {
    const y = H - 5 - (v / max) * (H - 10)
    if (!i) return 'M0 ' + y
    const lastX = xOf(i - 1)
    const lastY = H - 5 - (values[i - 1] / max) * (H - 10)
    const dx = (xOf(i) - lastX) * 0.38
    return line + ' C' + [lastX + dx, lastY, xOf(i) - dx, y, xOf(i), y].join(' ')
  }, '')
  const day = hover !== null && daily[hover] ? hover : null
  const markX = day !== null ? xOf(day) : W
  const barW = Math.min(36, (W / n) * 0.56)

  return (
    <section className="ov-chart ov-glass" aria-label="Performance insights">
      <div className="ov-chart-head">
        <div className="ov-metrics">
          {chartMetrics.map((k) => (
            <button key={k} aria-pressed={k === metric} onClick={() => pick(k)}>
              <span>{k}</span>
              <strong>{format(k, total[k])}</strong>
            </button>
          ))}
        </div>
        <div className="ov-modes" role="group" aria-label="Chart style">
          {modes.map(([id, label, Icon]) => (
            <button key={id} aria-label={label} title={label} aria-pressed={mode === id} onClick={() => setMode(id)}>
              <Icon size={15} />
            </button>
          ))}
        </div>
      </div>

      <div className="ov-plot" ref={plot} onPointerLeave={() => highlight(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {mode === 'dots' &&
            (['is-off', 'is-on', 'is-after'] as const).map((cls) => (
              <path
                key={cls}
                className={'ov-dots ' + cls}
                vectorEffect="non-scaling-stroke"
                d={dots
                  .filter((d) => (cls === 'is-off' ? !d.on : d.on && (cls === 'is-on') === d.x <= markX))
                  .map((d) => `M${d.x} ${d.y}h0`)
                  .join('')}
              />
            ))}
          {mode === 'bars' &&
            values.map((v, i) => {
              const h = Math.max(2, (v / max) * (H - 10))
              const x = Math.min(W - barW, Math.max(0, xOf(i) - barW / 2))
              return <rect key={i} x={x} y={H - 5 - h} width={barW} height={h} rx={Math.min(6, barW / 3)} className={day === i ? 'is-hot' : 'is-bar'} />
            })}
          {mode === 'line' && (
            <>
              <path d={path + ` L${W} ${H} H0Z`} className="ov-area" />
              <path d={path} className="ov-line" vectorEffect="non-scaling-stroke" />
            </>
          )}
          <path d={`M${markX} 0v${H}`} className={day === null ? 'ov-now' : 'ov-cursor'} vectorEffect="non-scaling-stroke" />
        </svg>
        {daily.map((d, i) => (
          <button
            key={i}
            aria-label={dateLabel(n - i - 1) + ' ' + metric + ' ' + format(metric, d[metric])}
            onPointerEnter={() => highlight(i)}
            onClick={() => highlight(i)}
            onFocus={() => highlight(i)}
            onBlur={() => highlight(null)}
          />
        ))}
        <output
          style={{ left: (markX / W) * 100 + '%' }}
          // near either edge the label hangs inward from the marker instead of centring on it
          data-edge={markX / W > 0.8 ? 'end' : markX / W < 0.2 ? 'start' : undefined}
          className={day === null ? 'is-now' : undefined}
        >
          {day === null ? 'Today' : dateLabel(n - day - 1)} · {format(metric, values[day ?? n - 1])}
        </output>
      </div>
      <div className="ov-dates">
        {[0, 1, 2, 3].map((i) => (
          <span key={i}>{dateLabel(Math.round(((n - 1) * (3 - i)) / 3))}</span>
        ))}
      </div>
    </section>
  )
}
