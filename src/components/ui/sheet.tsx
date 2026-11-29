import { X } from 'lucide-react'
import { m } from 'motion/react'
import { useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { appear } from '@/components/motion'
import { Button } from '@/components/ui/button'
import { SectionHeading } from '@/components/ui/section-heading'
import { leavingDialog, useModal } from '@/components/ui/use-modal'
import { cn } from '@/lib/utils'

/** Rises from the thumb, and sinks back to leave. */
const rise = appear({ y: 32 })

/**
 * A bottom sheet: the native modal `<dialog>` docked to the bottom of the column, by the thumb, titled by what it acts
 * on. For a set of actions that would otherwise push the list around (a habit's options). Escape, the backdrop and
 * "Close" call `onClose`; the parent closes it by unmounting it (inside an `AnimatePresence`, so it slides out).
 * Floats, so it's the one sheet with a shadow.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const isPresent = useModal(ref)
  return (
    <m.dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => (e.preventDefault(), onClose())}
      // A click on the backdrop lands on the dialog itself (it has no padding); one inside lands on its content.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      inert={!isPresent}
      variants={rise}
      initial="enter"
      animate="center"
      exit="exit"
      className={cn(
        'mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-xl border border-b-0 bg-card p-0 text-card-foreground shadow-lg backdrop:bg-black/50',
        !isPresent && leavingDialog,
      )}
    >
      <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="mb-3 flex items-start justify-between gap-2">
        <SectionHeading id={id} className="min-w-0 pt-2 break-words">
          {title}
        </SectionHeading>
        <Button type="button" variant="ghost" size="icon" aria-label={t('app.close')} onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      <div className="space-y-4">{children}</div>
      </div>
    </m.dialog>
  )
}

/** One group of a sheet's actions, under its small heading. */
export function SheetGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="space-y-1">
      <h3 id={id} className="px-1 text-sm font-semibold text-muted-foreground">
        {title}
      </h3>
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  )
}
