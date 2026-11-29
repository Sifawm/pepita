import { Sparkles } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { collapse, motionTokens } from '@/components/transitions'
import { buttonVariants } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import type { Diagnosis, Habit } from '@/domain'
import { withLeaving } from '@/lib/motion'

type Item = { diagnosis: Diagnosis; habit: Habit }

// What the diagnosis page answered ("Noted", "Paused until…") and which diagnosis, for the list it returns to. The page
// goes back in history, which carries no state, so it waits here for the next list to mount. `opened` is the list the
// diagnosis was opened from, as shown then: the one just answered is shown once more where it stood, and leaves from
// there. Taken on the press, not kept up to date by every list on screen: two lists (Today and a habit's detail, while
// one screen leaves and the other arrives) would overwrite each other.
let handoff = { text: '', answered: '', opened: [] as Item[] }
// eslint-disable-next-line react-refresh/only-export-components -- the page and the list it returns to share it
export const handDiagnosisNotice = (text: string, answered: string) => void (handoff = { ...handoff, text, answered })

const key = (item: Item) => item.diagnosis.id

/**
 * The diagnoses waiting for an answer, as links to their page (`/habit/:id/diagnosis`). Lives on Today (the
 * pending ones) and in the habit's detail (the snoozed one too). Cards fade and fold in and out; the list's own
 * bottom room (instead of the screen's gap) folds with the last one.
 */
export function DiagnosisList({ items }: { items: Item[] }) {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  // Read once, on mounting: each list keeps its own.
  const [{ answered: justAnswered, opened }] = useState(handoff)
  const [answered, setAnswered] = useState(justAnswered)
  const list = withLeaving(items, opened, key, answered)
  // Set a frame after mounting, so the status region is already there and announces it. Cleared in the frame, not before:
  // a remount (StrictMode) cancels the first one.
  useEffect(() => {
    if (!handoff.text) return
    const frame = requestAnimationFrame(() => {
      setNotice(handoff.text)
      handoff = { text: '', answered: '', opened: [] }
      // Back on the screen it was opened from, focus starts at the content (as when the diagnosis was a dialog).
      if (document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  // The answered card leaves once the screen has arrived, so the two movements don't blur into one.
  useEffect(() => {
    if (!answered) return
    const timer = setTimeout(() => setAnswered(''), motionTokens().base * 1000)
    return () => clearTimeout(timer)
  }, [answered])
  return (
    <>
      <AnimatePresence initial={false}>
        {list.length > 0 && (
          <m.ul key="list" {...collapse()} aria-label={t('diagnosis.notices')} className="mb-0 pb-6">
            <AnimatePresence initial={false}>
              {list.map((item) => (
                // Already answered: shown only to leave, out of reach meanwhile.
                <m.li key={key(item)} {...collapse()} inert={key(item) === answered} className="pb-2">
                  <Link
                    to={`/habit/${item.habit.id}/diagnosis`}
                    onClick={() => void (handoff.opened = items)}
                    className={buttonVariants({ variant: 'secondary', className: 'w-full text-left' })}
                  >
                    <Sparkles aria-hidden className="text-primary" />
                    {t('diagnosis.notice', { name: item.habit.name })}
                  </Link>
                </m.li>
              ))}
            </AnimatePresence>
          </m.ul>
        )}
      </AnimatePresence>
      <Notice>{notice}</Notice>
    </>
  )
}
