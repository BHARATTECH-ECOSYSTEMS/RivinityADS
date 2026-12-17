import * as React from 'react'
import { cn } from '@/lib/utils'

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(
        'flex min-h-24 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-[var(--ra-ink,_#111827)] shadow-sm outline-none transition-colors placeholder:text-[var(--ra-ink-secondary,_#4B5563)] focus-visible:border-[var(--ra-violet,_#7C3AED)] focus-visible:ring-2 focus-visible:ring-[var(--ra-violet,_#7C3AED)] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
)
Textarea.displayName = 'Textarea'

export { Textarea }
