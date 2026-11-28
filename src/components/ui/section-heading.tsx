import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A section's heading inside a screen: Headline (1.25rem, 700). An h2 unless the outline asks for another level. */
function SectionHeading({ as: Tag = 'h2', className, ...props }: ComponentProps<'h2'> & { as?: 'h2' | 'h3' | 'p' }) {
  return <Tag data-slot="section-heading" className={cn('text-xl font-bold', className)} {...props} />
}

export { SectionHeading }
