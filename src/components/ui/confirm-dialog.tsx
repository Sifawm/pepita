import { useId, useRef, type ReactNode } from 'react'
import { SectionHeading } from '@/components/ui/section-heading'
import { useModal } from '@/components/ui/use-modal'

/**
 * A confirmation that has to be read before going on (replacing all data, losing a draft): the native modal `<dialog>`,
 * so focus is trapped inside (`useModal`). Mark the safe option with `data-autofocus`. Escape calls `onCancel`; the parent
 * closes it by unmounting it, and focus goes back to where it was. Scrolls inside when the text is large.
 */
export function ConfirmDialog({ title, text, onCancel, children }: { title: string; text: ReactNode; onCancel: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useModal(ref)
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(e) => (e.preventDefault(), onCancel())}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg border bg-card p-6 text-card-foreground backdrop:bg-black/50"
    >
      <div className="space-y-4">
        <SectionHeading id={`${id}-title`}>{title}</SectionHeading>
        <p id={`${id}-text`}>{text}</p>
        <div className="flex flex-col gap-3">{children}</div>
      </div>
    </dialog>
  )
}
