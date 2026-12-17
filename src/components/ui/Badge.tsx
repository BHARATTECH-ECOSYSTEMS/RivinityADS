import type { HTMLAttributes } from 'react'

type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger'

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone
}

const toneStyles: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--ra-soft,_#F3F1EC)] text-[var(--ra-ink,_#111827)]',
  brand: 'bg-[var(--ra-soft,_#F3F1EC)] text-[var(--ra-ink,_#111827)]',
  success: 'bg-[var(--ra-mint,_#6EE7B7)] text-[var(--ra-ink,_#111827)]',
  warning: 'bg-[var(--ra-soft,_#F3F1EC)] text-[var(--ra-violet,_#7C3AED)]',
  danger: 'bg-[var(--ra-dark,_#14121D)] text-white',
}

export function Badge({ tone = 'neutral', className = '', ...props }: BadgeProps) {
  return (
    <span
      data-tone={tone}
      className={`ra-badge inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium ${toneStyles[tone]} ${className}`}
      {...props}
    />
  )
}
