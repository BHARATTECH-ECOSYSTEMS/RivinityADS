'use client'

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Lock, Mail, User } from 'lucide-react'
import { authAside } from '@/data/site'
import { gsap, Logo, reduced } from '@/components/reel/kit'
import './liquid-auth.css'

type Mode = 'login' | 'signup'
type Role = 'advertiser' | 'publisher' | 'admin'

const roles: { id: Role; title: string }[] = [
  { id: 'advertiser', title: 'Advertiser' },
  { id: 'publisher', title: 'Publisher' },
  { id: 'admin', title: 'Admin' },
]

/*
 * The blue panel is one SVG path between two edges, each running top to bottom as two cubic curves:
 * [topX, c1x, c1y, c2x, c2y, midX, midY, c3x, c3y, c4x, c4y, bottomX] in 0..100 card units.
 * Every shape has the same twelve numbers, so a mode swap is a plain number tween: the far edge
 * bulges out and floods the card, then the near edge pulls back in from the other side.
 */
type Edge = number[]
const isX = (i: number) => i === 0 || i === 11 || i % 2 === 1
const AT_0: Edge = [0, 0, 20, 0, 40, 0, 60, 0, 75, 0, 90, 0]
const AT_100: Edge = AT_0.map((v, i) => (isX(i) ? 100 : v))
const flip = (e: Edge) => e.map((v, i) => (isX(i) ? 100 - v : v))

const SHAPES = {
  desktop: { wave: [46, 56, 14, 60, 42, 48, 66, 38, 84, 24, 96, 14] },
  phone: { wave: [24, 26, 20, 28, 45, 25, 65, 23, 82, 21, 94, 20] },
}
// mid-flood bulge of the leading edge, and the trailing edge entering bottom first (as in the reference)
const BULGE: Edge = [80, 96, 20, 104, 50, 98, 70, 94, 85, 88, 96, 84]
const ENTER: Edge = [0, 0, 20, 0, 40, 6, 62, 14, 80, 24, 94, 40]

function rest(mode: Mode, phone: boolean) {
  const wave = (phone ? SHAPES.phone : SHAPES.desktop).wave
  return mode === 'login' ? { a: AT_0, b: wave } : { a: flip(wave), b: AT_100 }
}

function pathOf(a: Edge, b: Edge, vertical: boolean) {
  const p = (x: number, y: number) => (vertical ? `${y.toFixed(2)},${x.toFixed(2)}` : `${x.toFixed(2)},${y.toFixed(2)}`)
  return [
    `M${p(a[0], 0)}`,
    `L${p(b[0], 0)}`,
    `C${p(b[1], b[2])} ${p(b[3], b[4])} ${p(b[5], b[6])}`,
    `C${p(b[7], b[8])} ${p(b[9], b[10])} ${p(b[11], 100)}`,
    `L${p(a[11], 100)}`,
    `C${p(a[9], a[10])} ${p(a[7], a[8])} ${p(a[5], a[6])}`,
    `C${p(a[3], a[4])} ${p(a[1], a[2])} ${p(a[0], 0)}`,
    'Z',
  ].join(' ')
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function Field({
  id, label, icon, type = 'text', value, onChange, onBlur, error, autoComplete, trailing,
}: {
  id: string
  label: string
  icon: ReactNode
  type?: string
  value: string
  onChange: (v: string) => void
  onBlur: () => void
  error?: string
  autoComplete: string
  trailing?: ReactNode
}) {
  return (
    <div className="la-field" data-invalid={error ? '' : undefined}>
      <div className="la-field__box">
        <span className="la-field__icon" aria-hidden="true">{icon}</span>
        <input
          id={id}
          name={id}
          type={type}
          placeholder=" "
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <label htmlFor={id}>{label}</label>
        {trailing}
      </div>
      {error && <p id={`${id}-error`} className="la-field__error">{error}</p>}
    </div>
  )
}

/**
 * Sign in and create account on one card. A blue liquid panel sits beside the form; switching modes
 * floods the card with it and pours the form back in on the other side. Copy comes from src/data/site.
 */
export function LiquidAuth({ initial }: { initial: Mode }) {
  const router = useRouter()
  const card = useRef<HTMLDivElement>(null)
  const pathEl = useRef<SVGPathElement>(null)
  const [mode, setMode] = useState<Mode>(initial)
  const busy = useRef(false)
  const shape = useRef({ a: [...AT_0], b: [...AT_0] })
  const vertical = useRef(false)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [role, setRole] = useState<Role | ''>('')
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)

  const isSignup = mode === 'signup'
  const errors = {
    name: isSignup && !name.trim() ? 'Enter your name.' : undefined,
    email: !EMAIL.test(email.trim()) ? 'Enter a valid email address.' : undefined,
    password: password.length < 8 ? 'Use at least 8 characters.' : undefined,
    role: !role ? (isSignup ? 'Choose an account type.' : 'Choose a workspace.') : undefined,
  }
  const err = (f: keyof typeof errors) => (touched[f] || submitted ? errors[f] : undefined)
  const touch = (f: string) => () => setTouched((t) => ({ ...t, [f]: true }))

  const draw = () => {
    pathEl.current?.setAttribute('d', pathOf(shape.current.a, shape.current.b, vertical.current))
  }

  // the panel's resting shape follows the layout: side by side on wide cards, stacked on phones
  useLayoutEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)')
    const fit = () => {
      vertical.current = mq.matches
      if (busy.current) return
      const r = rest(mode, mq.matches)
      shape.current = { a: [...r.a], b: [...r.b] }
      draw()
    }
    fit()
    mq.addEventListener('change', fit)
    return () => mq.removeEventListener('change', fit)
  }, [mode])

  // entrance: the liquid edge settles from a little further out while the content rises in
  useEffect(() => {
    const el = card.current
    if (!el || reduced()) return
    const r = rest(initial, vertical.current)
    const from = initial === 'login' ? { b: r.b.map((v, i) => (isX(i) ? v + 8 : v)) } : { a: r.a.map((v, i) => (isX(i) ? v - 8 : v)) }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline()
      if (from.b) {
        shape.current.b = from.b
        tl.to(shape.current.b, { endArray: r.b, duration: 0.9, ease: 'expo.out', onUpdate: draw }, 0)
      } else if (from.a) {
        shape.current.a = from.a
        tl.to(shape.current.a, { endArray: r.a, duration: 0.9, ease: 'expo.out', onUpdate: draw }, 0)
      }
      tl.from('.la-sphere', { scale: 0.6, opacity: 0, duration: 0.7, ease: 'back.out(1.6)', stagger: 0.06 }, 0.15)
        .from('[data-in]', { y: 10, opacity: 0, duration: 0.5, ease: 'power3.out', stagger: 0.04 }, 0.2)
    }, el)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const swap = (next: Mode) => {
    if (busy.current || next === mode) return
    const el = card.current
    setSubmitted(false)
    setTouched({})
    const settle = () => {
      busy.current = false
      // the address follows the card once it has settled (changing it mid-swap made Next re-render)
      window.history.replaceState(null, '', next === 'login' ? '/login' : '/signup')
      card.current?.classList.remove('is-swapping')
      card.current?.querySelector<HTMLElement>('.la-form h1')?.focus({ preventScroll: true })
    }
    if (!el || reduced()) {
      setMode(next)
      requestAnimationFrame(settle)
      return
    }
    busy.current = true
    const phone = vertical.current
    const target = rest(next, phone)
    const toSignup = next === 'signup'
    // login -> signup: the right edge floods out to 100, then the left edge pours in from 0.
    // signup -> login is the mirror image.
    const lead = toSignup ? 'b' : 'a'
    const trail = toSignup ? 'a' : 'b'
    const bulge = toSignup ? BULGE : flip(BULGE)
    const full = toSignup ? AT_100 : AT_0
    const enter = toSignup ? ENTER : flip(ENTER)
    // the pouring edge runs a little past its resting place before it settles, like the reference's wave
    const over = target[trail].map((v, i) => (isX(i) ? v + (toSignup ? 8 : -8) : v))

    const tl = gsap.timeline({ onComplete: settle })
    tl.to(el.querySelectorAll('[data-in]'), { y: -8, opacity: 0, duration: 0.28, ease: 'power2.in', stagger: 0.02, force3D: false }, 0)
      .to(el.querySelectorAll('.la-sphere'), { scale: 0.5, opacity: 0, duration: 0.3, ease: 'power2.in', stagger: 0.04 }, 0.12)
      .to(shape.current[lead], { endArray: bulge, duration: 0.24, ease: 'power2.in', onUpdate: draw }, 0.4)
      .to(shape.current[lead], { endArray: full, duration: 0.18, ease: 'power1.out', onUpdate: draw }, '>')
      .call(() => {
        // swap the form while the card is fully covered and still: the React render can cost a frame
        // or two on phones, and a pause on solid blue hides it (the reference pauses here too)
        el.classList.add('is-swapping')
        setMode(next)
      })
      .to(shape.current[trail], { endArray: enter, duration: 0.18, ease: 'power1.in', onUpdate: draw }, '+=0.1')
      .to(shape.current[trail], { endArray: over, duration: 0.26, ease: 'power2.out', onUpdate: draw }, '>')
      .to(shape.current[trail], { endArray: target[trail], duration: 0.42, ease: 'sine.inOut', onUpdate: draw }, '>')
      .set(shape.current[lead], { endArray: target[lead], onComplete: draw }, '<')
      .fromTo(el.querySelectorAll('.la-sphere'), { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'back.out(1.6)', stagger: 0.05, immediateRender: false }, '<0.1')
      .add(() => {
        // the new form has rendered by now; bring its rows in one after another
        gsap.fromTo(el.querySelectorAll('[data-in]'), { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', stagger: 0.04, force3D: false })
      }, '<0.05')
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean) || !role) return
    setLoading(true)
    window.setTimeout(() => {
      router.push(role === 'admin' ? '/admin' : role === 'publisher' ? '/publisher' : '/overview')
    }, 450)
  }

  const aside = authAside[mode].title

  return (
    <div className="la-page">
      <div className="la-card" ref={card} data-mode={mode}>
        <svg className="la-liquid" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="la-blue" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#3d7bf2" />
              <stop offset="1" stopColor="#1d4fcf" />
            </linearGradient>
          </defs>
          <path ref={pathEl} fill="url(#la-blue)" d={pathOf(rest(initial, false).a, rest(initial, false).b, false)} />
        </svg>

        <span className="la-sphere la-sphere--main" aria-hidden="true" />
        <span className="la-sphere la-sphere--corner" aria-hidden="true" />
        <span className="la-sphere la-sphere--small" aria-hidden="true" />

        <section className="la-panel" aria-hidden="true">
          <Link href="/" className="la-brand" data-in tabIndex={-1}>
            <Logo size={20} />
            <span>RivinityADS</span>
          </Link>
          <p className="la-panel__title" data-in>{aside[0]}</p>
          <p className="la-panel__sub" data-in>{aside[1]}</p>
        </section>

        <section className="la-form" aria-labelledby="la-heading">
          <h1 id="la-heading" tabIndex={-1} data-in>{isSignup ? 'Create your account' : 'Sign in'}</h1>
          {isSignup && <p className="la-form__lead" data-in>Choose a workspace to explore. No account is created.</p>}

          <form onSubmit={submit} noValidate key={mode}>
            {isSignup && (
              <div data-in>
                <Field id="la-name" label="Name" icon={<User />} value={name} onChange={setName} onBlur={touch('name')} error={err('name')} autoComplete="name" />
              </div>
            )}
            <div data-in>
              <Field id="la-email" label="Email" type="email" icon={<Mail />} value={email} onChange={setEmail} onBlur={touch('email')} error={err('email')} autoComplete="email" />
            </div>
            <div data-in>
              <Field
                id="la-password"
                label="Password"
                type={show ? 'text' : 'password'}
                icon={<Lock />}
                value={password}
                onChange={setPassword}
                onBlur={touch('password')}
                error={err('password')}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                trailing={
                  <button type="button" className="la-show" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
                    {show ? 'Hide' : 'Show'}
                  </button>
                }
              />
            </div>

            <fieldset className="la-roles" data-in>
              <legend>{isSignup ? 'Choose your workspace' : 'Continue as'}</legend>
              <div className="la-roles__row">
                {roles.map((r) => (
                  <label key={r.id}>
                    <input type="radio" name="role" value={r.id} checked={role === r.id} onChange={() => setRole(r.id)} onBlur={touch('role')} aria-describedby={err('role') ? 'la-role-error' : undefined} />
                    <span>{r.title}</span>
                  </label>
                ))}
              </div>
              {err('role') && <p id="la-role-error" className="la-field__error">{err('role')}</p>}
            </fieldset>

            {!isSignup && (
              <div className="la-row" data-in>
                <Link href="/forgot-password" className="la-link">Forgot password?</Link>
              </div>
            )}

            <button type="submit" className="la-submit" disabled={loading} aria-busy={loading} data-in>
              {loading ? 'Please wait…' : isSignup ? 'Create account' : 'Continue to workspace'}
            </button>
          </form>

          <p className="la-switch" data-in>
            {isSignup ? 'Already have an account?' : 'New to RivinityADS?'}{' '}
            <a
              href={isSignup ? '/login' : '/signup'}
              className="la-link"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                e.preventDefault()
                swap(isSignup ? 'login' : 'signup')
              }}
            >
              {isSignup ? 'Sign in' : 'Create an account'}
            </a>
          </p>
        </section>
      </div>
      <p className="la-note">{authAside.note}</p>
    </div>
  )
}
