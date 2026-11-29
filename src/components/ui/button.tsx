import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// Minimum 44px touch target (AA) and always-visible focus.
const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md py-2 text-center text-base font-semibold pressable outline-none focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90 active:pressed-primary',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80 active:pressed-secondary',
        ghost: 'hover:bg-accent hover:text-accent-foreground active:pressed-accent active:text-accent-foreground',
        // Only for destroying data, never for a failure (The Never Red Rule).
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90 active:pressed-destructive',
        // The way into a destructive action (its confirmation uses `destructive`): Ember Red text and outline, no fill.
        'destructive-ghost': 'border border-destructive text-destructive hover:bg-destructive/10 active:bg-destructive/20',
      },
      // `icon`: a 44×44 button with only an icon (back, settings, card actions); it needs an `aria-label`.
      size: { default: 'px-4', icon: 'size-11 shrink-0 px-0' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

function Button({ className, variant, size, ...props }: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants }
