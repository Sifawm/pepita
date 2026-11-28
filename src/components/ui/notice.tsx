import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * The answer to an action ("Saved", "Moved to position 2"): a live region in Cricket Green. Always rendered, even empty,
 * so the screen reader hears what goes into it; empty, it takes no room. `hidden`: only for the screen reader, when
 * the screen already shows the change.
 */
function Notice({ hidden = false, className, ...props }: ComponentProps<'p'> & { hidden?: boolean }) {
  return <p role="status" data-slot="notice" className={cn(hidden ? 'sr-only' : 'text-sm font-semibold text-primary empty:sr-only', className)} {...props} />
}

export { Notice }
