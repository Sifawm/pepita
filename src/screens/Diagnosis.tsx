import { useLiveQuery } from 'dexie-react-hooks'
import { Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { handDiagnosisNotice } from '@/components/DiagnosisCard'
import { ExportIcsButton } from '@/components/Reminders'
import { ScreenHeader, StepProgress, useBackToOrigin } from '@/components/ScreenHeader'
import { Button, buttonVariants } from '@/components/ui/button'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { db, useSettings } from '@/db'
import { DIAGNOSIS_ACTIONS, DIAGNOSIS_PAUSE_DAYS, diagnosisPause, answerDiagnosis, isOpenDiagnosis, type DiagnosisAction, type Diagnosis, type Habit, type Law, type DiagnosisAnswer } from '@/domain'
import { formatDay } from '@/lib/utils'

const LAWS: Law[] = [1, 2, 3, 4]
const LONG = 'w-full text-left'

/**
 * A habit's open diagnosis as a page (G-01): cause, then action. Every answer leaves the page, never a dialog:
 * the actions that open another screen take its place in history, and the rest go back to where it was opened, with the notice.
 */
export default function DiagnosisScreen() {
  const { id } = useParams()
  const data = useLiveQuery(async () => {
    const [habit, diagnoses] = await Promise.all([db.habits.get(id!), db.diagnoses.where('habitId').equals(id!).toArray()])
    return { habit, diagnosis: diagnoses.find(isOpenDiagnosis) }
  }, [id])
  // Held from the first read: answering closes it, and the page must not turn into "nothing pending" on its way out.
  const [held, setHeld] = useState<{ habit: Habit; diagnosis: Diagnosis }>()
  if (!held && data?.habit && data.diagnosis) setHeld({ habit: data.habit, diagnosis: data.diagnosis })
  if (held) return <DiagnosisFlow {...held} />
  if (!data) return <ScreenSkeleton />
  return <NothingPending />
}

function DiagnosisFlow({ diagnosis, habit }: { diagnosis: Diagnosis; habit: Habit }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const settings = useSettings()
  const backToOrigin = useBackToOrigin('/')
  const [law, setLaw] = useState<Law>()
  // The .ics downloads without leaving (its button announces the result); it's saved when leaving with "Done".
  const [exported, setExported] = useState(false)

  // Between the two steps, focus goes to the new step's first sentence (the buttons it was on are gone).
  const lead = useRef<HTMLParagraphElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (!first.current) lead.current?.focus()
    first.current = false
  }, [law])

  const save = (a: DiagnosisAnswer) => db.diagnoses.put(answerDiagnosis(diagnosis, a))
  const leave = (notice: string) => (handDiagnosisNotice(notice, diagnosis.id), backToOrigin())
  // Opening another screen replaces this one: "back" from there returns to where the diagnosis was opened.
  const go = (to: string, state?: unknown) => navigate(to, { replace: true, state })

  const apply = async (action?: DiagnosisAction) => {
    if (!law || !settings) return
    await save({ status: 'answered', law, action })
    const edit = (step: string) => go(`/habit/${habit.id}/edit?step=${step}`)
    switch (action) {
      case 'edit_intention':
        return edit('intention')
      case 'edit_reward':
        return edit('reward')
      case 'edit_environment':
        return edit('environment')
      // Cause 3 keeps the `lower` suggestion active: it's confirmed in the habit's detail, never here.
      case 'minimum_only':
        return go(`/habit/${habit.id}`, { progression: true })
      case 'edit_identity':
        return go('/identities')
      case 'view_votes':
        return go(`/identities/${habit.identityId}`)
      case 'pause': {
        const paused = diagnosisPause({ habit, now: new Date(), settings })
        await db.habits.put(paused)
        return leave(t('pauses.pausedNotice', { date: formatDay(paused.pauses!.at(-1)!.end, i18n.language) }))
      }
      case 'archive':
        await db.habits.update(habit.id, { archived: true })
        return leave(t('diagnosis.archived'))
      default:
        return leave(t('diagnosis.thanks'))
    }
  }

  return (
    <div className="space-y-8">
      {/* From the actions, "back" returns to the causes, like a wizard's step. */}
      <ScreenHeader title={t('diagnosis.title', { name: habit.name })} onBack={law === undefined ? backToOrigin : () => (setLaw(undefined), setExported(false))} />
      <StepProgress n={law === undefined ? 1 : 2} total={2} />
      {law === undefined ? (
        <section className="space-y-4">
          <p ref={lead} tabIndex={-1} className="outline-none">
            {t('diagnosis.intro')}
          </p>
          <ul aria-label={t('diagnosis.causes.title')} className="space-y-2">
            {LAWS.map((l) => (
              <li key={l}>
                <Button variant="secondary" className={LONG} onClick={() => setLaw(l)}>
                  {t(`diagnosis.causes.${l}`)}
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 border-t pt-4">
            <Button variant="ghost" onClick={async () => (await save({ status: 'snoozed' }), leave(t('diagnosis.snoozed')))}>
              {t('diagnosis.snooze')}
            </Button>
            <Button variant="ghost" onClick={async () => (await save({ status: 'dismissed' }), leave(t('diagnosis.dismissed')))}>
              {t('diagnosis.dismiss')}
            </Button>
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          <p ref={lead} tabIndex={-1} className="flex gap-2 rounded-lg bg-accent p-3 text-accent-foreground outline-none">
            <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
            <span>
              <span className="sr-only">{t('wizard.pepita')} </span>
              {t(`diagnosis.tips.${law}`)}
            </span>
          </p>
          <ul aria-label={t('diagnosis.actions.title')} className="space-y-2">
            {DIAGNOSIS_ACTIONS[law].map((action, i) => (
              <li key={action}>
                {action === 'export_ics' ? (
                  <div onClickCapture={() => setExported(true)}>
                    <ExportIcsButton />
                  </div>
                ) : (
                  <Button className={LONG} variant={i === 0 ? 'default' : 'secondary'} onClick={() => apply(action)}>
                    {t(`diagnosis.actions.${action}`, { days: DIAGNOSIS_PAUSE_DAYS })}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 border-t pt-4">
            <Button variant="ghost" onClick={() => apply(exported ? 'export_ics' : undefined)}>
              {t(exported ? 'diagnosis.done' : 'diagnosis.justNote')}
            </Button>
            <Button variant="ghost" onClick={() => (setLaw(undefined), setExported(false))}>
              {t('diagnosis.otherCause')}
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}

/** An old link, or a diagnosis already answered: nothing to ask. */
function NothingPending() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <ScreenHeader title={t('diagnosis.none')} />
      <p className="text-muted-foreground">{t('diagnosis.noneHelp')}</p>
      <Link to="/" className={buttonVariants({ variant: 'secondary', className: 'w-full' })}>
        {t('app.goToday')}
      </Link>
    </div>
  )
}
