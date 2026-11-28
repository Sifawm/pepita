import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Nothing here yet: one muted sentence and, when there's a way to fill it, the action that does. */
function EmptyState({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div data-slot="empty-state" className={cn('space-y-3', className)}>
      <p className="text-muted-foreground">{children}</p>
      {action}
    </div>
  )
}

export { EmptyState }
