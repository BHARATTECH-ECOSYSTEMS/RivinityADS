import * as React from 'react'
import { cn } from '@/lib/utils'

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      className={cn(
        'flex h-11 w-full min-w-0 rounded-md border border-black/10 bg-white px-3 py-2 text-sm text-[var(--ra-ink,_#111827)] outline-none transition-colors placeholder:text-[var(--ra-ink-secondary,_#4B5563)] focus-visible:border-[var(--ra-violet,_#7C3AED)] focus-visible:ring-2 focus-visible:ring-[var(--ra-violet,_#7C3AED)] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
)
Input.displayName = 'Input'

export { Input }
