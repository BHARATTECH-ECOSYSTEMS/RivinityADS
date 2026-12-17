'use client'

import { Go, Logo } from '@/components/reel/kit'
import { Shader, CONTOUR } from '@/components/reel/Shader'
import { WireSite } from './WireSite'
import { Mark, Marked } from '@/components/reel/Mark'

export function AuthAside({ title, points }: { title: string[]; points: string[] }) {
  return (
    <aside className="rl-auth__aside">
      <Shader frag={CONTOUR} className="rl-auth__contour" />
      <div className="rl-auth__top">
        <Go href="/" className="rl-auth__brand" aria-label="RivinityADS home">
          <Logo size={22} />
          <span>RivinityADS</span>
        </Go>
        <Go href="/" className="rl-tlink rl-tlink--light">
          Back to home
        </Go>
      </div>
      <div className="rl-auth__copy">
        <h2 className="rl-h2 rl-h2--light">
          {title[0]}
          <br />
          <Marked>{title[1]}</Marked>
        </h2>
        <ul>
          {points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <div className="rl-auth__wire">
        <WireSite device="desktop" show={['banner', 'display', 'native', 'push']} />
      </div>
    </aside>
  )
}
