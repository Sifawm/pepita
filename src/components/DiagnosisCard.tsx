import { Bell, Sparkles } from 'lucide-react'
import { AnimatePresence, m, useIsPresent } from 'motion/react'
import { useContext, useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { HeaderSlot } from '@/components/ScreenHeader'
import { collapse, motionTokens } from '@/components/transitions'
import { Button, buttonVariants } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { db } from '@/db'
import { answerDiagnosis, type Diagnosis, type Habit } from '@/domain'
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
 * `bell` (Today): the list waits behind a bell in the header, in a popover with "dismiss all", so a run of bad days
 * doesn't push the habits down. The notice stays in the page, where it's seen and heard.
 */
export function DiagnosisList({ items, bell = false }: { items: Item[]; bell?: boolean }) {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  // Read once, on mounting: each list keeps its own.
  const [{ answered: justAnswered, opened }] = useState(handoff)
  const [answered, setAnswered] = useState(justAnswered)
  const list = withLeaving(items, opened, key, answered)
  const slot = useContext(HeaderSlot)
  const isPresent = useIsPresent()
  const popoverId = useId()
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
  const cards = (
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
  )
  // Leaving one screen for another, the bell goes with the screen it belongs to (like the title).
  const actions = bell && isPresent ? slot?.parentElement?.querySelector('[data-header-actions]') : undefined
  const dismissAll = async () => {
    await db.diagnoses.bulkPut(items.map(({ diagnosis }) => answerDiagnosis(diagnosis, { status: 'dismissed' })))
    setNotice(t('diagnosis.dismissedAll'))
    // The bell and its popover are gone: the focus starts again at the content.
    document.getElementById('main')?.focus({ preventScroll: true })
  }
  return (
    <>
      {!bell
        ? cards
        : actions &&
          items.length > 0 &&
          createPortal(
            <>
              <button
                type="button"
                popoverTarget={popoverId}
                aria-label={t('diagnosis.bell', { count: items.length })}
                className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'relative' })}
              >
                <Bell aria-hidden className="size-6" />
                {/* A count, never an alarm: Cricket Green, not red. */}
                <span aria-hidden className="absolute top-1.5 right-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[0.6875rem] font-extrabold text-primary-foreground tabular-nums">
                  {items.length}
                </span>
              </button>
              <div
                id={popoverId}
                popover="auto"
                aria-label={t('diagnosis.notices')}
                className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+3.75rem)] m-0 mx-auto max-h-[calc(100dvh-6rem)] max-w-[26rem] overflow-y-auto rounded-xl border bg-card p-4 text-card-foreground shadow-lg transition-[opacity,translate,display,overlay] transition-discrete duration-(--motion-base) ease-(--motion-ease-out) not-open:opacity-0 motion-safe:not-open:-translate-y-1 starting:open:opacity-0 motion-safe:starting:open:-translate-y-1"
              >
                <p className="mb-3 flex items-center gap-2 font-bold">
                  <Sparkles aria-hidden className="size-5 text-primary" />
                  {t('diagnosis.notices')}
                </p>
                <div className="[&_ul]:pb-0">{cards}</div>
                <Button variant="ghost" onClick={dismissAll} className="mt-1 w-full text-muted-foreground">
                  {t('diagnosis.dismissAll', { count: items.length })}
                </Button>
              </div>
            </>,
            actions,
          )}
      <Notice>{notice}</Notice>
    </>
  )
}
