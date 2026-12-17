/* Step and badge icons: one library (lucide), crisp at any size. */
import { Activity, Code2, Megaphone, MonitorCheck, PanelsTopLeft, ShieldCheck, type LucideIcon } from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  bulb: Megaphone,
  cursor: MonitorCheck,
  shield: ShieldCheck,
  code: Code2,
  slot: PanelsTopLeft,
  rocket: Activity,
}

export function StepIcon({ name, className = '' }: { name: string; className?: string }) {
  const I = ICONS[name] ?? Megaphone
  return <I className={`rl-icon ${className}`} strokeWidth={1.7} aria-hidden="true" />
}
