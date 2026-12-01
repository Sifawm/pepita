import { AlertCircle, CalendarDays, Check, Circle, Ellipsis } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link } from 'react-router'
import { appear, collapse } from '@/components/transitions'
import { AddValueForm } from '@/components/QuantitativeInputs'
import { SkipAndPause } from '@/components/Pauses'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Notice } from '@/components/ui/notice'
import { Sheet, SheetGroup } from '@/components/ui/sheet'
import { cardVariants } from '@/components/ui/card'
import { withId, db } from '@/db'
import { annotate, relapse, addValue, logicalDay, periodUnit, tap, type Settings, type Log, type TodayCard } from '@/domain'
import { haptic } from '@/lib/haptics'
import { cn, formatDay, identityName, quantitativeProgress, phraseText } from '@/lib/utils'

/**
 * Calibration: how long to hold for the full version. Tune it with real use. A gesture threshold, not an animation
 * duration (so not a motion token): the hold ring is drawn over exactly this time (`--ring-ms`, after its delay).
 */
const LONG_PRESS_MS = 500
/** The hold ring waits this long before drawing, so an ordinary tap never flashes it. */
const HOLD_RING_DELAY_MS = 120
/** The gesture hint shows until the person has checked in on this many different days. */
const HINT_DAYS = 7

/** Whether there are logs on at least `n` different days: stops counting as soon as there are (every card asks, over every log). */
const checkedInOn = (logs: Log[], n: number) => {
  const days = new Set<string>()
  return logs.some((l) => days.add(l.day).size >= n)
}

/** The streak as a quiet caption: nothing at 0, no "best" while it is the best. */
const streakText = ({ current, best }: TodayCard['streak'], t: TFunction) =>
  current === 0 ? null : current === best ? t('recovery.streakOnly', { current }) : t('recovery.streak', { current, best })

export type Panel = 'menu' | 'note' | 'relapse'

interface CardProps {
  card: TodayCard
  logs: Log[]
  settings: Settings
  panel?: Panel
  open: (panel?: Panel) => void
  celebrate: () => void
  onUndo?: (log: Log) => void
}

export function HabitCard(props: CardProps) {
  return props.card.habit.type === 'avoid' ? <AvoidCard {...props} /> : <YesNoCard {...props} />
}

/** Yes/no (tap = minimum, long press = full) and quantitative (a field to add values). */
function YesNoCard({ card, logs, settings, panel, open, celebrate, onUndo }: CardProps) {
  const layout = settings.cardStyle ?? 'full'
  const { t, i18n } = useTranslation()
  const { habit, identity, done, period, pause, recovering, streak } = card
  const last = card.logs.at(-1)
  const f = habit.frequency
  const q = habit.quantitative
  // "2 of 3 this week": only when the period spans more than a day or more than once. A quantitative habit, always.
  const counter = q
    ? quantitativeProgress(habit, period, t, i18n.language)
    : f.type === 'times_per_period' && (f.period !== 'day' || f.times > 1)
      ? t(`frequency.progress_${f.period}`, { progress: period.progress, required: period.required })
      : null
  const menuButton = useRef<HTMLButtonElement>(null)
  const [notice, setNotice] = useState('')
  // The check pops only for a vote cast here: done cards already on screen when Today opens just sit.
  const [logged, setLogged] = useState(false)
  const status = done
    ? q
      ? t(period.status === 'done_full' ? 'quantitative.status.full' : 'quantitative.status.minimum')
      : t(last?.type === 'full' ? 'today.doneFull' : 'today.doneMinimum')
    : pause
      ? t('pauses.pausedUntil', { date: formatDay(pause.end, i18n.language) })
      : period.status === 'skipped'
        ? t('pauses.skipped')
        : !q
          ? // A recovering card already names both gestures in its suggestion; the menu always does.
            recovering || checkedInOn(logs, HINT_DAYS)
            ? null
            : t('today.pending')
          : q.mode === 'at_least'
            ? t('quantitative.status.pending')
            : period.progress <= q.target
              ? t('quantitative.status.within')
              : // Names when it starts again (tomorrow, next week…), not a period in the abstract.
                t(`quantitative.status.over_${periodUnit(habit.frequency)}`)

  const onAdd = async (value: number) => {
    open()
    setLogged(true)
    const { log, vote } = addValue({ habit, logs, value, now: new Date(), settings })
    await db.logs.add(withId<Log>(log))
    if (vote) {
      haptic('minimum')
      celebrate()
    }
  }

  // A removed check-in is announced by the shared toast in Today; keep the log here so the menu can forward it.
  const cardButton = useRef<HTMLButtonElement>(null)
  const notifyUndo = (log?: Log) => {
    if (log) onUndo?.(log)
  }
  const remove = async (log?: Log) => {
    if (!log) return
    await db.logs.delete(log.id)
    notifyUndo(log)
  }

  const logVersion = async (version: 'minimum' | 'full') => {
    open()
    // The instant of the tap, not the last time the screen was painted.
    const now = new Date()
    setLogged(true)
    // Decided on the stored logs, in the transaction that writes: a quick second tap sees the first one's log
    // before the screen repaints, instead of logging the day twice.
    const removedLog = await db.transaction('rw', db.logs, async () => {
      const own = await db.logs.where('[habitId+day]').equals([habit.id, logicalDay(now, settings.dayCutoff)]).toArray()
      const action = tap({ habit, logs: own, now, settings, version })
      if (action.type === 'log') return void (await db.logs.add(withId<Log>(action.log)))
      await db.logs.delete(action.logId)
      return own.find((l) => l.id === action.logId)
    })
    if (removedLog) notifyUndo(removedLog)
    else {
      haptic(version)
      celebrate()
    }
  }
  const undo = async () => {
    open()
    await remove(last)
  }

  // Long press = full version. The click that follows it doesn't count as a tap.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const longPress = useRef(false)
  // Drives the ring that draws around the circle while holding: the timer made visible.
  const [holding, setHolding] = useState(false)
  const release = () => {
    clearTimeout(timer.current)
    setHolding(false)
  }

  const closeMenu = () => {
    open()
    menuButton.current?.focus()
  }
  // The pressed button disappears with the menu: focus goes back to "More options", not to the top of the page.
  const fromMenu = (action: () => Promise<unknown>) => () => {
    menuButton.current?.focus()
    void action()
  }

  // Quantitative cards aren't tapped: "at least" shows its progress as a ring, "at most" has no indicator (its text carries the state).
  const fraction = q ? Math.min(period.progress / q.target, 1) : 0
  const circle = q?.mode !== 'at_most' && (
        <span
          aria-hidden
          className={cn(
            'relative flex size-10 shrink-0 items-center justify-center rounded-full border-2',
            done ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-transparent',
          )}
        >
          {done ? (
            <Check className={cn('size-6', logged && 'motion-safe:animate-check-pop')} />
          ) : q ? (
            // A number inside the ring reads as a gauge, not as a circle to tap.
            <span className="text-xs font-bold text-muted-foreground tabular-nums">
              {(Math.floor(fraction * 100) / 100).toLocaleString(i18n.language, { style: 'percent' })}
            </span>
          ) : (
            <Circle className="size-6" />
          )}
          {q && !done && (
            <svg viewBox="0 0 40 40" className="pointer-events-none absolute -inset-0.5 size-10 -rotate-90 text-primary">
              <circle
                cx="20"
                cy="20"
                r="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - fraction}
                className="transition-[stroke-dashoffset] duration-(--motion-slow) ease-out motion-reduce:transition-none"
              />
            </svg>
          )}
          {/* Drawn over the border from 12 o'clock; it closes exactly when the full version is logged.
              Linear because it is a timer; opacity snaps on after the delay so the first arc is already visible.
              Reduced motion: the whole ring appears after the delay instead of being drawn. */}
          {!done && !q && (
            <svg viewBox="0 0 40 40" className="pointer-events-none absolute -inset-0.5 size-10 -rotate-90 text-primary">
              <circle
                cx="20"
                cy="20"
                r="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                pathLength={1}
                strokeDasharray={1}
                className={cn(
                  'transition-[stroke-dashoffset,opacity] motion-reduce:[stroke-dashoffset:0]',
                  // Durations follow transition-property: stroke-dashoffset, then opacity. With motion, the draw is the timer and
                  // opacity snaps on (1ms, not 0, so the delayed switch is a real transition). Reduced: the whole ring fades in over
                  // the same time instead, so it is never complete before the full version is logged.
                  holding
                    ? 'ease-linear [stroke-dashoffset:0] opacity-100 motion-safe:[transition-duration:var(--ring-ms),1ms] motion-reduce:[transition-duration:1ms,var(--ring-ms)]'
                    : 'ease-out [stroke-dashoffset:1] opacity-0',
                )}
                style={
                  holding
                    ? ({ '--ring-ms': `${LONG_PRESS_MS - HOLD_RING_DELAY_MS}ms`, transitionDelay: `${HOLD_RING_DELAY_MS}ms` } as CSSProperties)
                    : // Let go early, it retracts: an exit, the fast step.
                      { transitionDuration: 'var(--motion-fast)' }
                }
              />
            </svg>
          )}
        </span>
      )
  // Shared by every card style: the habit's name, struck through once done.
  const title = (
    <span id={`name-${habit.id}`} className="block text-base font-semibold break-words">
      <span
        className={cn(
          'box-decoration-clone bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_55%] bg-no-repeat transition-[background-size] duration-(--motion-slow) ease-out motion-reduce:transition-none',
          done ? 'bg-[length:100%_2px]' : 'bg-[length:0%_2px]',
        )}
      >
        {habit.name}
      </span>
    </span>
  )
  const recovery = (
    <AnimatePresence initial={false}>
      {recovering && !done && (
        <m.span key="recovery" {...collapse()} className="block font-semibold text-primary">
          {t(q ? 'recovery.suggestion' : 'recovery.suggestionGesture')}
        </m.span>
      )}
    </AnimatePresence>
  )
  const phrase = card.phrase ? phraseText(card.phrase, t) : !q && habit.minimumVersion ? t('today.minimum', { text: habit.minimumVersion }) : null
  const meta = [identityName(identity, t), counter].filter(Boolean).join(' · ')
  const streakLine = streakText(streak, t)
  const iconButton = buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-muted-foreground hover:text-foreground' })
  const menuToggle = (
    <button
      ref={menuButton}
      type="button"
      aria-label={t('today.options', { name: habit.name })}
      aria-expanded={panel === 'menu'}
      aria-haspopup="dialog"
      onClick={() => {
        setNotice('')
        open(panel === 'menu' ? undefined : 'menu')
      }}
      className={iconButton}
    >
      <Ellipsis aria-hidden />
    </button>
  )
  const calendarLink = (
    <Link to={`/habit/${habit.id}`} aria-label={t('habit.open', { name: habit.name })} className={iconButton}>
      <CalendarDays aria-hidden />
    </Link>
  )
  const tapProps = {
    ref: cardButton,
    type: 'button' as const,
    'aria-pressed': done,
    // Named by the habit alone; the rest is its description, not a seven-phrase name.
    'aria-labelledby': `name-${habit.id}`,
    'aria-describedby': `details-${habit.id}`,
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return
      longPress.current = false
      // On a done card a hold undoes like a tap does: no ring promising the full version.
      setHolding(!done)
      timer.current = setTimeout(() => {
        longPress.current = true
        // The ring stays closed: the done state replaces it (no unwinding before the check-in paints).
        void logVersion('full')
      }, LONG_PRESS_MS)
    },
    onPointerUp: release,
    onPointerLeave: release,
    onPointerCancel: release,
    // No system menu when holding down on mobile.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      if (longPress.current) longPress.current = false
      else void logVersion('minimum')
    },
  }
  // The card is the frame; the tap area and the icon buttons sit inside it. Pressing the tap area presses the card.
  const shell = cn(
    cardVariants({ padding: 'none' }),
    'flex min-w-0 transition-[background-color,border-color,scale] duration-(--motion-fast) ease-(--motion-ease-out)',
    done && 'border-primary bg-accent',
    recovering && !done && 'border-2 border-primary',
    !q && (done ? 'has-[.tap:active]:pressed-accent' : 'has-[.tap:hover]:bg-muted has-[.tap:active]:pressed-muted'),
    !q && 'motion-safe:has-[.tap:active]:scale-[0.98]',
  )
  const tapClass =
    'tap flex min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-lg text-left outline-none select-none [-webkit-touch-callout:none] focus-visible:focus-ring'
  const bar = q?.mode === 'at_most' && (
    <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-muted" title={`${period.progress} / ${q.target}`}>
      <div
        className={cn('h-full rounded-full transition-all', period.progress > q.target ? 'bg-foreground' : 'bg-primary')}
        style={{ width: `${Math.min(100, (period.progress / q.target) * 100)}%` }}
      />
    </div>
  )
  const textBlock = (lines: React.ReactNode) => (
    <span className={cn('min-w-0 flex-1 transition-colors duration-(--motion-slow)', done && 'text-muted-foreground')}>
      {title}
      <span id={`details-${habit.id}`} className="block text-sm text-muted-foreground">
        {recovery}
        {lines}
      </span>
    </span>
  )

  // Full style: identity, streak and the icon buttons share a footer, the same on every card type.
  const footer = (
    <div className="flex items-center gap-2 border-t border-border/60 pl-3">
      <span id={`meta-${habit.id}`} className="min-w-0 flex-1 py-2 text-xs break-words text-muted-foreground">
        {[meta, streakLine].filter(Boolean).join(' · ')}
      </span>
      {calendarLink}
      {menuToggle}
    </div>
  )

  const cardBody = (
    q ? (
      <div className={cn(shell, 'flex-col')}>
        <div className={cn('flex flex-col gap-3 py-3 pl-3', layout === 'full' ? 'pr-3' : 'pr-1')}>
          <div className="flex items-center gap-3">
            {circle}
            {textBlock(
              <>
                {layout !== 'simple' && phrase && <span className="block break-words first-letter:uppercase">{phrase}</span>}
                <span className="block break-words">{(layout === 'full' ? [status] : [meta, status, streakLine]).filter(Boolean).join(' · ')}</span>
              </>,
            )}
            {layout !== 'full' && (
              <div className={cn('flex shrink-0 self-start', layout === 'compact' && 'flex-col')}>
                {layout !== 'simple' && calendarLink}
                {menuToggle}
              </div>
            )}
          </div>
          {bar && <div className={cn(layout !== 'full' && 'pr-2')}>{bar}</div>}
          <div className={cn(layout !== 'full' && 'pr-2')}>
            <AddValueForm compact unit={q.unit} name={habit.name} mode={q.mode} target={q.target} progress={period.progress} onAdd={onAdd} />
          </div>
        </div>
        {layout === 'full' && footer}
      </div>
    ) : layout === 'compact' ? (
      <div className={shell}>
        <button {...tapProps} className={cn(tapClass, 'min-h-16 py-3 pl-3')}>
          {circle}
          {textBlock(
            <>
              {phrase && <span className="block break-words first-letter:uppercase">{phrase}</span>}
              <span className="block break-words">{[meta, status, streakLine].filter(Boolean).join(' · ')}</span>
            </>,
          )}
        </button>
        <div className="flex shrink-0 flex-col justify-center py-1 pr-1">
          {calendarLink}
          {menuToggle}
        </div>
      </div>
    ) : layout === 'full' ? (
      <div className={cn(shell, 'flex-col')}>
        <button {...tapProps} aria-describedby={`details-${habit.id} meta-${habit.id}`} className={cn(tapClass, 'items-start p-3 pb-2')}>
          {circle}
          {textBlock(
            <>
              {phrase && <span className="block break-words first-letter:uppercase">{phrase}</span>}
              {status && <span className="block">{status}</span>}
            </>,
          )}
        </button>
        {footer}
      </div>
    ) : (
      <div className={shell}>
        <button {...tapProps} className={cn(tapClass, 'min-h-14 py-2.5 pl-3')}>
          {circle}
          {textBlock(<span className="block break-words">{[status ?? meta, streakLine].filter(Boolean).join(' · ')}</span>)}
        </button>
        <div className="flex shrink-0 items-center pr-1">{menuToggle}</div>
      </div>
    )
  )

  return (
    <div className="@container space-y-2">
      {cardBody}

      {/* Slides out on close; leaving Today ("Edit") takes it along instead of leaving it over the next screen. */}
      <AnimatePresence propagate>
      {panel === 'menu' && (
        // Accessible alternative to the long press: every action as a button, in a sheet by the thumb that doesn't push
        // the list. "Log" what happened today; "Organize" the habit itself.
        <Sheet title={habit.name} onClose={closeMenu}>
          {(!q && !done) || last ? (
            <SheetGroup title={t('today.sheetLog')}>
              {!q && !done && (
                <>
                  {/* The gesture, always at hand here: the card stops hinting it after the first days. */}
                  <p className="px-4 pb-1 text-sm text-muted-foreground">{t('today.pending')}</p>
                  {/* Each version reads as what was written for it: the full one has no other place on screen. */}
                  <Button variant="ghost" className="justify-start text-left" data-autofocus onClick={fromMenu(() => logVersion('minimum'))}>
                    {habit.minimumVersion ? t('today.logMinimumWith', { text: habit.minimumVersion }) : t('today.logMinimum')}
                  </Button>
                  <Button variant="ghost" className="justify-start text-left" onClick={fromMenu(() => logVersion('full'))}>
                    {habit.fullVersion ? t('today.logFullWith', { text: habit.fullVersion }) : t('today.logFull')}
                  </Button>
                </>
              )}
              {last && (
                <>
                  <Button variant="ghost" className="justify-start" data-autofocus={done || !!q || undefined} onClick={() => open('note')}>
                    {t(last.note ? 'today.editNote' : 'today.addNote')}
                  </Button>
                  <Button variant="ghost" className="justify-start" onClick={fromMenu(undo)}>
                    {t('today.undo')}
                  </Button>
                </>
              )}
            </SheetGroup>
          ) : null}
          <SheetGroup title={t('today.sheetOrganize')}>
            {layout === 'simple' && (
              <Link to={`/habit/${habit.id}`} className={buttonVariants({ variant: 'ghost', className: 'justify-start' })}>
                {t('identityDetail.calendar')}
              </Link>
            )}
            <Link to={`/habit/${habit.id}/edit`} className={buttonVariants({ variant: 'ghost', className: 'justify-start' })}>
              {t('wizard.edit')}
            </Link>
            <SkipAndPause
              card={card}
              settings={settings}
              onDone={(text) => {
                setNotice(text)
                closeMenu()
              }}
            />
          </SheetGroup>
        </Sheet>
      )}
      </AnimatePresence>
      <Notice>{notice}</Notice>

      {panel === 'note' && last && <NoteEditor log={last} onClose={closeMenu} />}
    </div>
  )
}

/**
 * Habit to avoid: there's nothing to check; the clean day adds its vote only when it closes.
 * "I slipped" opens a form with the optional trigger.
 */
function AvoidCard({ card, settings, panel, open }: CardProps) {
  const layout = settings.cardStyle ?? 'full'
  const { t, i18n } = useTranslation()
  const { habit, identity, period, pause, relapses, streak } = card
  const laws = habit.inverseLaws ?? {}
  const menuButton = useRef<HTMLButtonElement>(null)
  const relapseButton = useRef<HTMLButtonElement>(null)
  const [notice, setNotice] = useState('')
  const relapsed = relapses.length > 0
  const status = relapsed
    ? t('avoid.relapsed')
    : pause
      ? t('pauses.pausedUntil', { date: formatDay(pause.end, i18n.language) })
      : period.status === 'skipped'
        ? t('pauses.skipped')
        : t('avoid.clean')
  const clean = !relapsed && !pause && period.status !== 'skipped'

  const close = (focusTarget: HTMLButtonElement | null, text = '') => {
    open()
    setNotice(text)
    focusTarget?.focus()
  }

  const iconButton = buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-muted-foreground hover:text-foreground' })
  const lawsLine = (['substitute', 'cue', 'friction'] as const)
    .filter((law) => laws[law])
    .map((law) => t(`avoid.${law}`, { text: laws[law] }))
    .join(' · ')
  const cardBody = (
    <div className={cardVariants({ padding: 'none', className: cn('flex min-w-0', layout === 'full' ? 'flex-col' : 'items-start', relapsed && 'border-dashed') })}>
      <div className={cn('min-w-0 flex-1 py-3 pl-4', layout === 'full' && 'pr-4 pb-1')}>
        <span id={`name-${habit.id}`} className="block text-base font-semibold break-words">
          {habit.name}
        </span>
        {layout !== 'simple' && lawsLine && <span className="block text-sm break-words text-muted-foreground">{lawsLine}</span>}
        <span className="block text-sm break-words text-muted-foreground">
          <span className={cn(clean && 'font-semibold text-primary')}>{status}</span>
          {[layout === 'full' ? null : identityName(identity, t), streakText(streak, t)].filter(Boolean).map((x) => ` · ${x}`)}
        </span>
        {layout !== 'full' && relapseToggle('-ml-3 mt-1')}
      </div>
      {layout === 'full' ? (
        <div className="flex items-center gap-2 border-t border-border/60 pl-1">
          {relapseToggle('flex-1 justify-start')}
          <Link to={`/habit/${habit.id}`} aria-label={t('habit.open', { name: habit.name })} className={iconButton}>
            <CalendarDays aria-hidden />
          </Link>
          {menuToggle(iconButton)}
        </div>
      ) : (
        <div className={cn('flex shrink-0 py-1 pr-1', layout === 'compact' && 'flex-col')}>
          {layout === 'compact' && (
            <Link to={`/habit/${habit.id}`} aria-label={t('habit.open', { name: habit.name })} className={iconButton}>
              <CalendarDays aria-hidden />
            </Link>
          )}
          {menuToggle(iconButton)}
        </div>
      )}
    </div>
  )
  function relapseToggle(className: string) {
    return (
      <Button
        ref={relapseButton}
        variant="ghost"
        className={cn('gap-2 px-3 text-sm text-muted-foreground hover:text-foreground', className)}
        aria-expanded={panel === 'relapse'}
        aria-describedby={`name-${habit.id}`}
        onClick={() => {
          setNotice('')
          open(panel === 'relapse' ? undefined : 'relapse')
        }}
      >
        <AlertCircle aria-hidden className="size-4" />
        {t('avoid.add')}
      </Button>
    )
  }
  function menuToggle(className: string) {
    return (
      <button
        ref={menuButton}
        type="button"
        aria-label={t('today.options', { name: habit.name })}
        aria-expanded={panel === 'menu'}
        aria-haspopup="dialog"
        onClick={() => {
          setNotice('')
          open(panel === 'menu' ? undefined : 'menu')
        }}
        className={className}
      >
        <Ellipsis aria-hidden />
      </button>
    )
  }

  return (
    <div className="@container space-y-2">
      {cardBody}

      {panel === 'relapse' && (
        <RelapseForm
          habitId={habit.id}
          onRecord={async (trigger) => {
            await db.logs.add(withId<Log>(relapse({ habit, trigger, now: new Date(), settings })))
            close(relapseButton.current, t('avoid.recorded'))
          }}
          onClose={() => close(relapseButton.current)}
        />
      )}

      <AnimatePresence propagate>
      {panel === 'menu' && (
        <Sheet title={habit.name} onClose={() => close(menuButton.current)}>
          {relapsed && (
            <SheetGroup title={t('today.sheetLog')}>
              <Button
                variant="ghost"
                className="justify-start"
                data-autofocus
                onClick={async () => {
                  await db.logs.delete(relapses[relapses.length - 1].id)
                  close(menuButton.current, t('avoid.undone'))
                }}
              >
                {t('avoid.undo')}
              </Button>
            </SheetGroup>
          )}
          <SheetGroup title={t('today.sheetOrganize')}>
            {layout === 'simple' && (
              <Link to={`/habit/${habit.id}`} className={buttonVariants({ variant: 'ghost', className: 'justify-start' })}>
                {t('identityDetail.calendar')}
              </Link>
            )}
            <Link to={`/habit/${habit.id}/edit`} className={buttonVariants({ variant: 'ghost', className: 'justify-start' })}>
              {t('wizard.edit')}
            </Link>
            <SkipAndPause card={card} settings={settings} onDone={(text) => close(menuButton.current, text)} />
          </SheetGroup>
        </Sheet>
      )}
      </AnimatePresence>
      <Notice>{notice}</Notice>
    </div>
  )
}

function RelapseForm({ habitId, onRecord, onClose }: { habitId: string; onRecord: (trigger: string) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation()
  const [trigger, setTrigger] = useState('')
  const id = `trigger-${habitId}`
  return (
    <form
      className={cardVariants({ padding: 'inline', className: 'space-y-2' })}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onSubmit={(e) => {
        e.preventDefault()
        void onRecord(trigger)
      }}
    >
      <p className="text-sm">{t('avoid.help')}</p>
      <Label htmlFor={id}>{t('avoid.trigger')}</Label>
      <Input id={id} autoFocus value={trigger} onChange={(e) => setTrigger(e.target.value)} placeholder={t('avoid.triggerExample')} autoComplete="off" />
      <div className="flex gap-2">
        <Button type="submit">{t('avoid.record')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          {t('habit.cancel')}
        </Button>
      </div>
    </form>
  )
}

/** A log's optional note (today's on the card; any day's in the calendar). */
export function NoteEditor({ log, onClose }: { log: Log; onClose: () => void }) {
  const { t } = useTranslation()
  const [text, setText] = useState(log.note ?? '')
  const id = `note-${log.id}`
  return (
    <form
      className={cardVariants({ padding: 'inline', className: 'space-y-2' })}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onSubmit={async (e) => {
        e.preventDefault()
        await db.logs.put(annotate(log, text))
        onClose()
      }}
    >
      <Label htmlFor={id}>{t('today.note')}</Label>
      <Textarea id={id} autoFocus rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('today.noteExample')} />
      <div className="flex gap-2">
        <Button type="submit">{t('today.saveNote')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          {t('habit.cancel')}
        </Button>
      </div>
    </form>
  )
}

/** The "+1 vote" toast grows in from just below and shrinks back down to leave. */
const celebrationMotion = appear({ y: 16, scale: 0.9 })

/** "+1 vote · identity". Goes away on its own unless it has focus; the note stays at hand in the menu. */
export function Celebration({
  text,
  animationKey,
  onAddNote,
  onClose,
}: {
  text?: string
  /** Changes on every log: the animation restarts even if the text repeats. */
  animationKey: number
  onAddNote: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [pinned, setPinned] = useState(false)
  useEffect(() => {
    if (!text || pinned) return
    const id = setTimeout(onClose, 5000)
    return () => clearTimeout(id)
  }, [text, animationKey, pinned, onClose])
  // Escape removes it without moving focus, in case it covers what has focus (WCAG 2.4.11).
  useEffect(() => {
    if (!text) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [text, onClose])

  return (
    // Positioned by Today's floating stack. The live region holds only the sentence and always exists, so every
    // celebration is announced once (the key makes a repeated text count as new); the button sits outside it, and its
    // description is that same sentence, which the visible copy doesn't repeat to the screen reader.
    <>
      <p id="celebration-text" role="status" className="sr-only">
        {text && <span key={animationKey}>{text}</span>}
      </p>
      {/* A new celebration replaces the old one in place: the old one fades out over it while the new one comes in. */}
      <AnimatePresence mode="popLayout">
      {text && (
        <m.div
          key={animationKey}
          variants={celebrationMotion}
          initial="enter"
          animate="center"
          exit="exit"
          onFocus={() => setPinned(true)}
          onBlur={() => setPinned(false)}
          // Wraps: with large text the button drops below the sentence instead of leaving the screen.
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-lg bg-primary p-3 pl-4 text-primary-foreground shadow-lg"
        >
          {/* 10rem basis: beside the button at normal sizes, on its own line once the text is large. */}
          <span aria-hidden className="min-w-0 flex-[1_1_10rem] text-lg font-bold">
            {text}
          </span>
          <Button variant="secondary" aria-describedby="celebration-text" onClick={onAddNote}>
            {t('today.addNote')}
          </Button>
        </m.div>
      )}
      </AnimatePresence>
    </>
  )
}
