import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import type { Diagnosis, Habit } from '@/domain'

// What the diagnosis page answered ("Noted", "Paused until…"), for the list it returns to. The page goes back in history,
// which carries no state, so it waits here for the next list to mount.
let handoff = ''
// eslint-disable-next-line react-refresh/only-export-components -- the page and the list it returns to share it
export const handDiagnosisNotice = (text: string) => void (handoff = text)

/**
 * The diagnoses waiting for an answer, as links to their page (`/habit/:id/diagnosis`). Lives on Today (the
 * pending ones) and in the habit's detail (the snoozed one too).
 */
export function DiagnosisList({ items }: { items: { diagnosis: Diagnosis; habit: Habit }[] }) {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  // Set a frame after mounting, so the status region is already there and announces it. Cleared in the frame, not before:
  // a remount (StrictMode) cancels the first one.
  useEffect(() => {
    if (!handoff) return
    const frame = requestAnimationFrame(() => {
      setNotice(handoff)
      handoff = ''
      // Back on the screen it was opened from, focus starts at the content (as when the diagnosis was a dialog).
      if (document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <>
      {items.length > 0 && (
        <ul aria-label={t('diagnosis.notices')} className="space-y-2">
          {items.map(({ diagnosis, habit }) => (
            <li key={diagnosis.id}>
              <Link to={`/habit/${habit.id}/diagnosis`} className={buttonVariants({ variant: 'secondary', className: 'w-full text-left' })}>
                <Sparkles aria-hidden className="text-primary" />
                {t('diagnosis.notice', { name: habit.name })}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="empty:sr-only text-sm text-muted-foreground">
        {notice}
      </p>
    </>
  )
}
