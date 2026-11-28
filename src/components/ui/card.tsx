import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * A card: Card White on the page, 1px Linen Line, 12px radius, no shadow (it stays on the page). `p-4` for cards, `p-3`
 * for inline panels (a form or note under a habit), `p-2` for a menu of full-width buttons, none for a folding card
 * (its summary and body pad themselves). For an element other than a div (li, form, section, details), use `cardVariants`.
 */
const cardVariants = cva('rounded-lg border bg-card text-card-foreground', {
  variants: {
    padding: { default: 'p-4', inline: 'p-3', menu: 'p-2', none: '' },
  },
  defaultVariants: { padding: 'default' },
})

function Card({ className, padding, ...props }: ComponentProps<'div'> & VariantProps<typeof cardVariants>) {
  return <div data-slot="card" className={cn(cardVariants({ padding, className }))} {...props} />
}

// eslint-disable-next-line react-refresh/only-export-components
export { Card, cardVariants }
