import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Pencil } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { AddValueForm } from '@/components/QuantitativeInputs'
import { DiagnosisList } from '@/components/DiagnosisCard'
import { ProgressionSuggestion } from '@/components/ProgressionSuggestion'
import { SeriesChart } from '@/components/SeriesChart'
import { NoteEditor } from '@/components/HabitCard'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { withId, db, useSettings } from '@/db'
import {
  failureNote,
  habitCalendar,
  weekday,
  isOpenDiagnosis,
  logicalDay,
  isVote,
  evaluateHabit,
  heatmap,
  relapse,
  skip,
  progressionSuggestion,
  addDays,
  type Settings,
  type FailureNote,
  type CalendarDay,
  type Day,
  type PeriodStatus,
  type HabitEvaluation,
  type Habit,
  type Law,
  type New,
  type Log,
} from '@/domain'
import { cn, focusById, formatDay } from '@/lib/utils'
import { ScreenHeader } from '@/components/ScreenHeader'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { SectionHeading } from '@/components/ui/section-heading'
import { Notice } from '@/components/ui/notice'
import { Card, cardVariants } from '@/components/ui/card'

const toDate = (day: Day) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// The one look per status, in the calendar and the heatmap (on a cell with a 2px border). Shape, on top of color
// (WCAG 1.4.1): filled = full, light with a green edge = minimum, dashed = not done, dotted = skipped, hatched = paused.
const STYLE: Record<PeriodStatus, string> = {
  done_full: 'border-primary bg-primary text-primary-foreground',
  done_minimum: 'border-primary bg-accent',
  failed: 'border-dashed border-input',
  in_progress: 'border-input',
  not_scheduled: 'border-transparent text-muted-foreground',
  skipped: 'border-dotted border-input text-muted-foreground',
  // Hatched: a pause is a shape, not only a tint.
  paused: 'border-transparent bg-[repeating-linear-gradient(135deg,var(--input)_0_1px,transparent_1px_6px)] text-muted-foreground',
}

/**
 * A habit's detail in three zones: its state (streak, diagnosis, suggestion), the calendar to edit any past day, and
 * "Progress and settings" folded (strength, heatmap, minimum/full, how often). Editing lives in the header.
 */
export default function HabitDetailScreen() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const settings = useSettings()
  const data = useLiveQuery(
    async () => ({
      habit: await db.habits.get(id),
      logs: await db.logs.where('habitId').equals(id).toArray(),
      diagnoses: await db.diagnoses.where('habitId').equals(id).toArray(),
      dismissedSuggestions: await db.dismissedSuggestions.where('habitId').equals(id).toArray(),
    }),
    [id],
  )

  if (!data || !settings) return <ScreenSkeleton />
  if (!data.habit)
    return (
      <>
        <ScreenHeader title={t('habit.notFound')} />
        <p className="text-muted-foreground">{t('habit.notFoundHelp')}</p>
      </>
    )

  const now = new Date()
  const evaluation = evaluateHabit({ ...data, habit: data.habit, now, settings })
  // The unanswered ones (pending or snoozed): the core leaves at most one per habit.
  const open = data.diagnoses.filter(isOpenDiagnosis).map((diagnosis) => ({ diagnosis, habit: data.habit! }))

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <ScreenHeader
          title={data.habit.name}
          action={
            <Link to={`/habit/${id}/edit`} aria-label={t('wizard.edit')} className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-primary' })}>
              <Pencil aria-hidden />
            </Link>
          }
        />
        {/* In the background: the streak is a reference, not the main thing. */}
        <p className="text-sm text-muted-foreground">
          {t('recovery.streak', { ...evaluation.streak })}
          {' · '}
          {t('recovery.streakHelp')}
        </p>
      </header>
      <DiagnosisList items={open} />
      {!data.habit.archived && (
        <ProgressionSuggestion habit={data.habit} suggestion={progressionSuggestion({ ...data, habit: data.habit, now, settings })} settings={settings} />
      )}
      <Calendar habit={data.habit} logs={data.logs} settings={settings} />
      {/* Context, read now and then: folded so the calendar is the only grid of days on screen. */}
      <details className={cardVariants({ padding: 'none', className: 'group' })}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-2 outline-none focus-visible:focus-ring-inset [&::-webkit-details-marker]:hidden">
          <SectionHeading className="flex-1">
            {t('habitDetail.progress')}
          </SectionHeading>
          <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-8 px-4 pt-2 pb-4">
          <Strength evaluation={evaluation} today={logicalDay(now, settings.dayCutoff)} />
          <Heatmap habit={data.habit} logs={data.logs} now={now} settings={settings} />
          {/* When avoiding there are no versions: every clean day is full. */}
          {data.habit.type !== 'avoid' && <Ratio {...evaluation.ratio} />}
          {/* One owner per rule (D-03): the frequency is edited only in the habit's edit. When avoiding, the period is always the day. */}
          {data.habit.type !== 'avoid' && (
            <Link to={`/habit/${id}/edit?step=frequency`} className={buttonVariants({ variant: 'secondary', className: 'w-full' })}>
              {t('habit.frequency')}
            </Link>
          )}
        </div>
      </details>
    </div>
  )
}

function Strength({ evaluation: { strength }, today }: { evaluation: HabitEvaluation; today: Day }) {
  const { t } = useTranslation()
  const points = strength.map((p) => ({ day: p.day, value: Math.round(p.value * 100) }))
  return (
    <section aria-labelledby="strength" className="space-y-4">
      <h3 id="strength" className="text-lg font-bold">
        {t('habitDetail.strength')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('habitDetail.strengthHelp')}</p>
      {points.length ? (
        <SeriesChart
          points={points}
          end={today}
          max={100}
          summary={t('habitDetail.strengthSummary', { value: points.at(-1)!.value })}
          columns={[t('habitDetail.dayColumn'), t('habitDetail.strengthColumn')]}
        />
      ) : (
        <p className="text-muted-foreground">{t('habitDetail.notStarted')}</p>
      )}
    </section>
  )
}

const HEATMAP_WEEKS = 26

// The heatmap's cells are at most 20px: a dotted border would read as the dashed one there, so a skipped day is a centered
// dot instead. Everything else is the calendar's look. The legend with the day count is the text alternative.
const CELL: Record<PeriodStatus, string> = {
  ...STYLE,
  skipped: 'border-transparent bg-[radial-gradient(circle,var(--muted-foreground)_25%,transparent_30%)]',
}

function Heatmap({ habit, logs, now, settings }: { habit: Habit; logs: Log[]; now: Date; settings: Settings }) {
  const { t, i18n } = useTranslation()
  const map = heatmap({ habit, logs, weeks: HEATMAP_WEEKS, now, settings })
  if (!map.days.length) return null
  const statusName = (s: PeriodStatus) => t(habit.type === 'avoid' ? `avoid.status.${s}` : `habit.status.${s}`)
  const statuses = (['done_full', 'done_minimum', 'failed', 'skipped', 'paused'] as const).filter((s) => habit.type !== 'avoid' || s !== 'done_minimum')
  return (
    <section aria-labelledby="heatmap" className="space-y-4">
      <h3 id="heatmap" className="text-lg font-bold">
        {t('habitDetail.heatmap')}
      </h3>
      <p className="text-sm text-muted-foreground">
        {t('habitDetail.heatmapHelp')} {formatDay(map.start, i18n.language)} – {formatDay(map.end, i18n.language)}
      </p>
      <div aria-hidden className="grid grid-flow-col grid-rows-7 gap-0.5" style={{ gridTemplateColumns: `repeat(${map.days.length / 7}, minmax(0, 1.25rem))` }}>
        {map.days.map((d) => (
          <span key={d.day} className={cn('aspect-square rounded-sm border-2 border-transparent', d.status && CELL[d.status])} />
        ))}
      </div>
      <ul aria-label={t('habit.legend')} className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {statuses.map((s) => (
          <li key={s} className="flex items-center gap-2">
            <span aria-hidden className={cn('size-4 rounded-sm border-2', CELL[s])} />
            {statusName(s)} · {t('habitDetail.days', { count: map.days.filter((d) => d.status === s).length })}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Ratio({ minimum, full }: { minimum: number; full: number }) {
  const { t } = useTranslation()
  const total = minimum + full
  return (
    <section aria-labelledby="ratio" className="space-y-4">
      <h3 id="ratio" className="text-lg font-bold">
        {t('habitDetail.ratio')}
      </h3>
      {total ? (
        <>
          <div aria-hidden className="flex h-3 overflow-hidden rounded-full">
            <div className="bg-primary/40" style={{ width: `${(minimum / total) * 100}%` }} />
            <div className="flex-1 bg-primary" />
          </div>
          <p className="font-semibold">{t('habitDetail.ratioText', { minimum, full })}</p>
          <p className="text-sm text-muted-foreground">{t('habitDetail.ratioHelp')}</p>
        </>
      ) : (
        <p className="text-muted-foreground">{t('habitDetail.noRatio')}</p>
      )}
    </section>
  )
}

function Calendar({ habit, logs, settings }: { habit: Habit; logs: Log[]; settings: Settings }) {
  const { t, i18n } = useTranslation()
  const now = new Date()
  const today = logicalDay(now, settings.dayCutoff)
  const [month, setMonth] = useState(today)
  const [selected, setSelected] = useState<Day>(today)
  const calendar = habitCalendar({ habit, logs, month, now, settings })
  const day = calendar.days.find((d) => d.day === selected && d.editable)
  const longDate = (d: Day) => toDate(d).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })
  const statusName = (s: PeriodStatus) => t(habit.type === 'avoid' ? `avoid.status.${s}` : `habit.status.${s}`)
  const label = (d: CalendarDay) => [longDate(d.day), d.status && statusName(d.status), t('habit.logs', { count: d.logs.length })].filter(Boolean).join(' · ')

  return (
    <section aria-labelledby="calendar" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('habit.previousMonth')}
          disabled={calendar.start <= habit.startDate}
          onClick={() => setMonth(addDays(calendar.start, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <SectionHeading id="calendar" className="min-w-0 text-center break-words first-letter:uppercase" aria-live="polite">
          {toDate(calendar.start).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' })}
        </SectionHeading>
        <Button variant="ghost" size="icon" aria-label={t('habit.nextMonth')} disabled={calendar.end >= today} onClick={() => setMonth(addDays(calendar.end, 1))}>
          <ChevronRight aria-hidden />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <span key={d} aria-hidden className="text-xs font-semibold text-muted-foreground capitalize">
            {new Date(2024, 0, d).toLocaleDateString(i18n.language, { weekday: 'narrow' })}
          </span>
        ))}
        {/* The week starts on Monday: blanks up to day 1. */}
        {Array.from({ length: weekday(calendar.start) - 1 }, (_, i) => (
          <span key={`blank${i}`} aria-hidden />
        ))}
        {calendar.days.map((d) => {
          const dayNumber = Number(d.day.slice(8))
          if (!d.editable)
            return (
              <span key={d.day} className="flex min-h-11 items-center justify-center text-muted-foreground" aria-hidden>
                {dayNumber}
              </span>
            )
          return (
            <button
              key={d.day}
              type="button"
              aria-label={label(d)}
              aria-pressed={d.day === day?.day}
              onClick={() => setSelected(d.day)}
              className={cn(
                'relative flex min-h-11 flex-col items-center justify-center rounded-md border-2 font-semibold pressable outline-none',
                'focus-visible:focus-ring',
                // The selected day trades its status look for the selection: the panel below names its status, the check stays.
                d.day === day?.day ? 'selected-day' : d.status && STYLE[d.status],
                // The pressed fill follows the day's own: green when done in full, the selection's wash, else a step of ink.
                d.day !== day?.day && d.status === 'done_full'
                  ? 'active:pressed-primary'
                  : d.day === day?.day || d.status === 'done_minimum'
                    ? 'active:pressed-accent'
                    : 'active:pressed-muted',
              )}
            >
              <span aria-hidden>{dayNumber}</span>
              {/* Under 16px on purpose: a decorative mark inside a 44px day whose label already says it. */}
              {d.logs.some(isVote) && <Check aria-hidden className="size-3" />}
            </button>
          )
        })}
      </div>

      {day && <EditDay key={day.day} habit={habit} day={day} title={longDate(day.day)} statusName={statusName} settings={settings} />}

      {/* Read once, so folded and below the editor: the grid and the selected day fit on one screen. The cells already pair color with shape. */}
      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center rounded-md px-1 font-semibold outline-none focus-visible:focus-ring">
          {t('habit.legendToggle')}
        </summary>
        <p className="pt-2 text-muted-foreground">{t('habit.help')}</p>
        <ul aria-label={t('habit.legend')} className="flex flex-wrap gap-x-4 gap-y-2 pt-2">
          {(['done_full', 'done_minimum', 'failed', 'in_progress', 'skipped', 'paused'] as const)
            .filter((s) => habit.type !== 'avoid' || s !== 'done_minimum')
            .map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span aria-hidden className={cn('size-5 rounded-sm border-2', STYLE[s])} />
                {statusName(s)}
              </li>
            ))}
        </ul>
      </details>
    </section>
  )
}

/**
 * Log, fix, annotate, skip or undo a day. The evaluation (and the diagnoses) recompute
 * on their own when the logs change.
 */
function EditDay({
  habit,
  day,
  title,
  statusName,
  settings,
}: {
  habit: Habit
  day: CalendarDay
  title: string
  statusName: (s: PeriodStatus) => string
  settings: Settings
}) {
  const { t, i18n } = useTranslation()
  const [noteFor, setNoteFor] = useState<string>()
  const [menuFor, setMenuFor] = useState<string>()
  // Async, not the bare Dexie promise: a failed write reaches `SaveFailure` instead of vanishing.
  const save = async (log: New<Log>) => void (await db.logs.add(withId<Log>(log)))
  // Minimum, full and value have no rule to apply: they're written as is.
  const add = (type: Log['type'], value?: number) => save({ habitId: habit.id, day: day.day, type, ...(value !== undefined && { value }) })
  const context = { habit, day: day.day, now: new Date(), settings }
  const q = habit.quantitative
  // An unmet period (past or current) can also be skipped from here.
  const skippable = day.status === 'failed' || day.status === 'in_progress'

  return (
    <Card className="space-y-3">
      <h3 id="day-title" tabIndex={-1} className="text-lg font-semibold outline-none first-letter:uppercase">
        {title}
      </h3>
      <p aria-live="polite" className="text-muted-foreground">
        {day.status && `${statusName(day.status)} · `}
        {day.logs.length ? t('habit.logs', { count: day.logs.length }) : t('habit.noLogs')}
      </p>
      {day.logs.length > 0 && (
        <ul className="space-y-2">
          {day.logs.map((l) => {
            const other = l.type === 'minimum' ? 'full' : 'minimum'
            return (
              <li key={l.id} className="space-y-2">
                {/* One visible action per log; the rest behind "⋯" so logging stays the zone's only strong button. */}
                <div className="flex items-center gap-1">
                  <span id={`log-${l.id}`} className="min-w-0 flex-1 font-semibold">
                    {l.type === 'value' ? `${l.value?.toLocaleString(i18n.language)} ${q?.unit}` : t(`habit.type.${l.type}`)}
                    {(l.reason ?? l.trigger) && <span className="font-normal text-muted-foreground"> · {l.reason ?? l.trigger}</span>}
                    {l.note && <span className="block font-normal break-words text-muted-foreground">{l.note}</span>}
                  </span>
                  <Button variant="ghost" aria-describedby={`log-${l.id}`} onClick={async () => (await db.logs.delete(l.id), focusById('day-title'))}>
                    {t('habit.undo')}
                  </Button>
                  <Button
                    id={`log-menu-${l.id}`}
                    variant="ghost"
                    size="icon"
                    aria-label={t('habit.logOptions')}
                    aria-describedby={`log-${l.id}`}
                    aria-expanded={menuFor === l.id}
                    aria-controls={`log-actions-${l.id}`}
                    onClick={() => setMenuFor(menuFor === l.id ? undefined : l.id)}
                  >
                    <Ellipsis aria-hidden />
                  </Button>
                </div>
                {menuFor === l.id && (
                  <div id={`log-actions-${l.id}`} className="flex flex-wrap gap-2">
                    {isVote(l) && (
                      <Button variant="secondary" aria-describedby={`log-${l.id}`} onClick={async () => void (await db.logs.update(l.id, { type: other }))}>
                        {t(`habit.switchTo.${other}`)}
                      </Button>
                    )}
                    <Button variant="secondary" aria-describedby={`log-${l.id}`} onClick={() => (setMenuFor(undefined), setNoteFor(l.id))}>
                      {t(l.note ? 'today.editNote' : 'today.addNote')}
                    </Button>
                  </div>
                )}
                {noteFor === l.id && (
                  <NoteEditor
                    log={l}
                    onClose={() => {
                      setNoteFor(undefined)
                      focusById(`log-menu-${l.id}`)
                    }}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
      {q ? (
        <AddValueForm unit={q.unit} name={habit.name} onAdd={(value) => add('value', value)} />
      ) : habit.type === 'avoid' ? (
        <Button variant="secondary" onClick={() => save(relapse(context))}>
          {t('avoid.add')}
        </Button>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => add('minimum')}>{t('habit.add.minimum')}</Button>
          <Button variant="secondary" onClick={() => add('full')}>
            {t('habit.add.full')}
          </Button>
        </div>
      )}
      {skippable && (
        <Button variant="ghost" className="w-full" onClick={() => save(skip(context))}>
          {t('habit.skip')}
        </Button>
      )}
      {day.status === 'failed' && day.period && <NoteFailure habitId={habit.id} period={day.period} />}
    </Card>
  )
}

/** Optional reason for a failure (one per period). Saving it empty deletes it. */
function NoteFailure({ habitId, period }: { habitId: string; period: Day }) {
  const notes = useLiveQuery(() => db.failureNotes.where({ habitId, period }).toArray(), [habitId, period])
  if (!notes) return null
  return <FailureForm key={`${habitId} ${period}`} habitId={habitId} period={period} existing={notes[0]} />
}

const lawOption =
  'flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-md border px-3 py-2 has-[:checked]:selected has-[:checked]:font-bold has-[:focus-visible]:focus-ring'

function FailureForm({ habitId, period, existing }: { habitId: string; period: Day; existing?: FailureNote }) {
  const { t } = useTranslation()
  const [law, setLaw] = useState(existing?.law ? String(existing.law) : '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [saved, setSaved] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const fresh = failureNote({ habitId, period, law: law ? (Number(law) as Law) : undefined, note })
    // Without a law or a note there's nothing left to save: any existing one is deleted.
    if (!fresh) await (existing && db.failureNotes.delete(existing.id))
    else await db.failureNotes.put(existing ? { id: existing.id, createdAt: existing.createdAt, ...fresh } : withId<FailureNote>(fresh))
    setSaved(true)
  }

  return (
    <form onSubmit={save} aria-labelledby="note-failure" className="space-y-3 border-t pt-3">
      <h4 id="note-failure" className="font-semibold">
        {t('recovery.record')}
      </h4>
      <p className="text-sm text-muted-foreground">{t('recovery.recordHelp')}</p>
      {/* Short options, the same causes as the diagnosis, as radios that wrap: a native select cuts them at large text sizes.
          The law each one belongs to goes underneath. */}
      <fieldset aria-describedby="law-hint" className="space-y-2">
        <legend className="mb-2 text-sm leading-snug font-semibold">{t('recovery.law')}</legend>
        <div className="flex flex-wrap gap-2">
          {['', '1', '2', '3', '4'].map((l) => (
            <label key={l} className={lawOption}>
              <input type="radio" name="law" value={l} className="size-5 shrink-0 accent-primary" checked={law === l} onChange={() => (setLaw(l), setSaved(false))} />
              <span className="min-w-0 break-words hyphens-auto">{l ? t(`diagnosis.causes.${l}`) : t('recovery.noLaw')}</span>
            </label>
          ))}
        </div>
        <p id="law-hint" className="text-sm text-muted-foreground empty:hidden">
          {law && t(`recovery.lawHint.${law}`)}
        </p>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="failure-note">{t('recovery.note')}</Label>
        <Input id="failure-note" value={note} onChange={(e) => (setNote(e.target.value), setSaved(false))} />
      </div>
      <Button type="submit" variant="secondary">
        {t('recovery.save')}
      </Button>
      <Notice>{saved && t('recovery.saved')}</Notice>
    </form>
  )
}
