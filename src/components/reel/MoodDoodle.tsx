'use client'

import { useEffect, useId, useRef, useState } from 'react'
import styles from './MoodDoodle.module.css'

type Mood = 'curious' | 'delighted' | 'focused' | 'surprised'
const reactions: Record<Mood, Mood> = {
  curious: 'delighted', delighted: 'surprised', focused: 'curious', surprised: 'delighted',
}
const tilt = { curious: -12, delighted: 9, focused: -4, surprised: 13 }

// Both renderers use the same ink drawing, in a 112-unit square with y pointing down.
type Mark = [number, number, number, number] | [number, number, number, number, number, number, number]
function expression(mood: Mood): Mark[] {
  const marks: Mark[] = []
  for (const side of [-1, 1]) {
    const x = 11 * side
    if (mood === 'delighted') {
      marks.push([x - 5, -2, x, -12, x + 5, -2, 4.6], [x - 3, -15, x, -18, x + 3, -15, 2])
    } else {
      const surprised = mood === 'surprised'
      const focused = mood === 'focused'
      marks.push([x, -4, surprised ? 5 : 3.8, focused ? 5 : 7.6])
      if (focused) marks.push([side * 5, -10, x, -11, side * 16, -16, 3.8])
      else {
        const y = surprised || side < 0 ? -17 : -13
        marks.push([x - 4, y, x, y - 5, x + 4, y - 1, 2.7])
      }
    }
  }
  if (mood === 'surprised') marks.push([0, 12, 6, 8])
  if (mood === 'delighted') marks.push([-13, 7, 0, 29, 13, 7, 5])
  if (mood === 'focused') marks.push([-6, 12, 0, 8, 6, 12, 4])
  if (mood === 'curious') marks.push([-7, 11, 2, 18, 11, 7, 4.4])
  return marks
}

function rays(a: number) {
  return 8 * Math.cos(8 * a + 0.55 * Math.sin(3 * a)) + 2 * Math.sin(5 * a)
}

const outline = Array.from({ length: 160 }, (_, i) => {
  const a = i * Math.PI / 80
  const r = 41 + rays(a)
  return [r * Math.cos(a), r * Math.sin(a)].map(n => n.toFixed(1)).join(',')
}).join(' ')

function Still({ mood }: { mood: Mood }) {
  const id = useId()
  return (
    <svg aria-hidden="true" viewBox="-56 -56 112 112">
      <defs>
        <radialGradient id={id} cx=".38" cy=".28" r=".72">
          <stop stopColor="#f6ff84" />
          <stop offset=".68" stopColor="#dcf23c" />
          <stop offset="1" stopColor="#96ad0b" />
        </radialGradient>
      </defs>
      <g transform={`rotate(${tilt[mood]})`}>
        <polygon points={outline} fill={`url(#${id})`} />
        <ellipse cx="-23" cy="-21" rx="6" ry="2.6" fill="white" opacity=".75" transform="rotate(-35 -23 -21)" />
        {expression(mood).map((m, i) => m.length === 4
          ? <ellipse key={i} cx={m[0]} cy={m[1]} rx={m[2]} ry={m[3]} fill="#10110d" />
          : <path key={i} d={`M${m[0]} ${m[1]}Q${m[2]} ${m[3]} ${m[4]} ${m[5]}`} fill="none" stroke="#10110d" strokeWidth={m[6]} strokeLinecap="round" />
        )}
      </g>
    </svg>
  )
}

function mount(T: typeof import('three'), button: HTMLButtonElement, mood: Mood) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-56, 56, 56, -56, 1, 300)
  camera.position.z = 150
  const head = new T.Group()
  scene.add(head)
  const key = new T.DirectionalLight(0xfffeed, 1.87)
  key.position.set(-3, 5, 4)
  const rim = new T.DirectionalLight(0xf7ffcf, 2.6)
  rim.position.set(4, 2, -3)
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0xaaba71, 1.95))

  // Stretch the equator into rounded points. Fading the lobes towards the
  // poles leaves an uninterrupted domed surface for the raised ink.
  const shell = new T.SphereGeometry(1, 96, 64)
  const pos = shell.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const r = 41 + rays(Math.atan2(-y, x)) * (1 - z * z) ** 3
    pos.setXYZ(i, r * x, r * y, 26 * z)
  }
  shell.computeVertexNormals()
  const lime = new T.MeshPhongMaterial({ color: 0xcdf437, specular: 0xc8c9be, shininess: 85 })
  const black = new T.MeshPhongMaterial({ color: 0x101109, specular: 0x595959, shininess: 24 })
  const bead = new T.SphereGeometry(1, 20, 14)
  head.add(new T.Mesh(shell, lime))
  const point = (x: number, y: number) => new T.Vector3(x, -y, 26 * Math.sqrt(1 - (x*x + y*y) / 1681))
  function face(name: Mood) {
    const group = new T.Group()
    head.add(group)
    function dot(p: InstanceType<typeof T.Vector3>, w: number, h: number) {
      const mesh = new T.Mesh(bead, black)
      mesh.position.copy(p)
      mesh.scale.set(w, h, w)
      group.add(mesh)
    }
    for (const m of expression(name)) {
      const start = point(m[0], m[1])
      if (m.length === 4) dot(start, m[2], m[3])
      else {
        const end = point(m[4], m[5])
        const mid = point(m[2], m[3])
        // Lift the control point to keep the stroke on the convex surface.
        mid.z = 2 * point((m[0]+2*m[2]+m[4])/4, (m[1]+2*m[3]+m[5])/4).z - (start.z + end.z)/2
        const line = new T.QuadraticBezierCurve3(start, mid, end)
        const r = m[6] / 2
        group.add(new T.Mesh(new T.TubeGeometry(line, 18, r, 8), black))
        dot(start, r, r)
        dot(end, r, r)
      }
    }
    return group
  }
  const rest = face(mood), reaction = face(reactions[mood])
  button.appendChild(canvas)
  let visible = false, frame = 0, last = 0, active = false
  let tx = 0, ty = 0, x = 0, y = 0, bounce = 0, velocity = 0
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const request = () => {
    if (visible && !frame && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    frame = 0
    if (!visible || document.hidden || context?.isContextLost()) return
    const dt = Math.min(1 / 30, (now - last) / 1000)
    last = now
    const ease = 1 - Math.exp(-15 * dt)
    x += (tx - x) * ease
    y += (ty - y) * ease
    velocity += (-265 * bounce - 17 * velocity) * dt
    bounce += velocity * dt
    if (still.matches) x = y = tx = ty = bounce = velocity = 0
    head.rotation.set(y * .36, x * .46, -tilt[mood] * Math.PI / 180 - x * .13 + bounce * .32)
    head.scale.set(1 - bounce * .12, 1 + bounce * .22, 1)
    head.position.y = bounce * 4
    rest.visible = !active
    reaction.visible = active
    renderer.render(scene, camera)
    button.dataset.ready = ''
    if (Math.abs(velocity) + Math.abs(bounce) + Math.abs(tx - x) + Math.abs(ty - y) > .002) request()
  }
  function aim(event: PointerEvent) {
    if (event.pointerType === 'touch' || still.matches) return
    const rect = button.getBoundingClientRect()
    tx = 2 * (event.clientX - rect.left) / rect.width - 1
    ty = 2 * (event.clientY - rect.top) / rect.height - 1
    request()
  }
  const resize = new ResizeObserver(() => {
    const side = Math.min(512, Math.ceil(button.clientWidth * Math.min(devicePixelRatio, 2)))
    renderer.setSize(side, side, false)
    request()
  })
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    request()
  })
  const lost = () => { delete button.dataset.ready }
  viewport.observe(button)
  resize.observe(button)
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', request)
  button.addEventListener('pointermove', aim)
  document.addEventListener('visibilitychange', request)
  still.addEventListener('change', request)
  return {
    react(on: boolean) {
      if (active !== on) velocity = on ? 13 : -9
      active = on
      if (!on) tx = ty = 0
      request()
    },
    dispose() {
      cancelAnimationFrame(frame)
      viewport.disconnect()
      resize.disconnect()
      button.removeEventListener('pointermove', aim)
      document.removeEventListener('visibilitychange', request)
      still.removeEventListener('change', request)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', request)
      lost()
      canvas.remove()
      scene.traverse(obj => { if (obj instanceof T.Mesh) obj.geometry.dispose() })
      black.dispose()
      lime.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

export function MoodDoodle({ mood, className = '' }: { mood: Mood; className?: string }) {
  const button = useRef<HTMLButtonElement>(null)
  const [hover, setHover] = useState(false)
  const [tap, setTap] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const active = hover !== tap
  const scene = useRef<ReturnType<typeof mount>>(undefined)
  useEffect(() => {
    const el = button.current
    if (!el) return
    let disposed = false
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      near.disconnect()
      import('three').then(T => {
        if (disposed) return
        scene.current = mount(T, el, mood)
        scene.current?.react(el.dataset.active === 'true')
      }).catch(() => { /* The inline drawing still reacts without WebGL. */ })
    }, { rootMargin: '300px' })
    near.observe(el)
    return () => {
      disposed = true
      near.disconnect()
      scene.current?.dispose()
      scene.current = undefined
    }
  }, [mood])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { scene.current?.react(active) }, [active])
  return (
    <button
      ref={button}
      type="button"
      className={`${styles.doodle} ${className}`}
      aria-label={`Play with the ${mood} star`}
      data-active={active}
      onPointerEnter={e => { if (e.pointerType !== 'touch') setHover(true) }}
      onPointerLeave={() => setHover(false)}
      onClick={() => {
        clearTimeout(timer.current)
        setTap(true)
        timer.current = window.setTimeout(() => setTap(false), 850)
      }}
    >
      <Still mood={active ? reactions[mood] : mood} />
    </button>
  )
}
