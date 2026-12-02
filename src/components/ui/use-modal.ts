import { useIsPresent, type Variants } from 'motion/react'
import { useLayoutEffect, type RefObject } from 'react'
import { cn } from '@/lib/utils'

/**
 * A closed dialog playing its exit: still drawn where it was (a closed `<dialog>` is hidden and leaves the top layer),
 * above the page, and dimming it the way its backdrop did, so the dim fades out with it.
 */
const leavingDialog = 'fixed inset-0 z-50 block shadow-[0_0_0_100vmax_rgb(0_0_0/0.5)]'

/** The backdrop fades in with the dialog's entrance (over base; a dialog entering over another step sets its own). */
const backdropFade = 'backdrop:transition-opacity backdrop:duration-(--motion-base) backdrop:ease-out starting:backdrop:opacity-0'

/**
 * Opens a `<dialog>` as a modal while it's mounted: focus trapped inside, on its `[data-autofocus]` (not `autoFocus`:
 * `showModal` would move focus to the first control). Unmounting closes it and gives focus back to where it was.
 * A layout effect, so focus is back before whatever replaces it mounts and takes it (an editor's own autofocus).
 *
 * Under an `AnimatePresence` the dialog closes as soon as it starts leaving, not when its exit ends: the page is usable
 * again right away and focus moves on at once (back to where it was, or to what replaces it). Returns the props to spread
 * on the `m.dialog`: its enter/exit (`variants`) and `className`, with the backdrop fading in (`backdropFade`); while
 * leaving it's closed, so it's drawn as `leavingDialog` and kept `inert`.
 */
export function useModal(ref: RefObject<HTMLDialogElement | null>, variants: Variants, className: string) {
  const isPresent = useIsPresent()
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog || dialog.open || !isPresent) return
    const before = document.activeElement
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => {
      dialog.close()
      if (before instanceof HTMLElement) before.focus()
    }
  }, [ref, isPresent])
  return { variants, initial: 'enter', animate: 'center', exit: 'exit', inert: !isPresent, className: cn(backdropFade, className, !isPresent && leavingDialog) } as const
}
