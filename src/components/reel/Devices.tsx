/* Device frames built in code around Prakhar's console screenshots. */

type Kind = 'browser' | 'laptop' | 'phone' | 'tablet'

export function Device({ kind, src, alt = '' }: { kind: Kind; src: string; alt?: string }) {
  if (kind === 'phone')
    return (
      <div className="rl-dev rl-dev--phone">
        <div className="rl-dev__glass">
          <img src={src} alt={alt} loading="lazy" draggable={false} />
          <span className="rl-dev__notch" />
        </div>
      </div>
    )
  if (kind === 'tablet')
    return (
      <div className="rl-dev rl-dev--tablet">
        <div className="rl-dev__glass">
          <img src={src} alt={alt} loading="lazy" draggable={false} />
        </div>
      </div>
    )
  if (kind === 'laptop')
    return (
      <div className="rl-dev rl-dev--laptop">
        <div className="rl-dev__lid">
          <div className="rl-dev__glass">
            <img src={src} alt={alt} loading="lazy" draggable={false} />
          </div>
        </div>
        <div className="rl-dev__base" />
      </div>
    )
  return (
    <div className="rl-dev rl-dev--browser">
      <div className="rl-dev__glass">
        <img src={src} alt={alt} loading="lazy" draggable={false} />
      </div>
    </div>
  )
}
