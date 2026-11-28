import { useLayoutEffect, type RefObject } from 'react'

/**
 * Opens a `<dialog>` as a modal while it's mounted: focus trapped inside, on its `[data-autofocus]` (not `autoFocus`:
 * `showModal` would move focus to the first control). Unmounting closes it and gives focus back to where it was.
 * A layout effect, so focus is back before whatever replaces it mounts and takes it (an editor's own autofocus).
 */
export function useModal(ref: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog || dialog.open) return
    const before = document.activeElement
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => {
      dialog.close()
      if (before instanceof HTMLElement) before.focus()
    }
  }, [ref])
}
