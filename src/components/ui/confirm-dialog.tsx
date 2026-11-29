import { m } from 'motion/react'
import { useId, useRef, type ReactNode } from 'react'
import { appear } from '@/components/motion'
import { SectionHeading } from '@/components/ui/section-heading'
import { leavingDialog, useModal } from '@/components/ui/use-modal'
import { cn } from '@/lib/utils'

/** Settles gently into place, and back to leave. */
const settle = appear({ scale: 0.95 })

/**
 * A confirmation that has to be read before going on (replacing all data, losing a draft): the native modal `<dialog>`,
 * so focus is trapped inside (`useModal`). Mark the safe option with `data-autofocus`. Escape calls `onCancel`; the parent
 * closes it by unmounting it (inside an `AnimatePresence`, so it fades out), and focus goes back to where it was.
 * Scrolls inside when the text is large.
 */
export function ConfirmDialog({ title, text, onCancel, children }: { title: string; text: ReactNode; onCancel: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const isPresent = useModal(ref)
  return (
    <m.dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(e) => (e.preventDefault(), onCancel())}
      inert={!isPresent}
      variants={settle}
      initial="enter"
      animate="center"
      exit="exit"
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg border bg-card p-6 text-card-foreground backdrop:bg-black/50',
        !isPresent && leavingDialog,
      )}
    >
      <div className="space-y-4">
        <SectionHeading id={`${id}-title`}>{title}</SectionHeading>
        <p id={`${id}-text`}>{text}</p>
        <div className="flex flex-col gap-3">{children}</div>
      </div>
    </m.dialog>
  )
}
