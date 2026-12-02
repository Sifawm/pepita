import { liveQuery } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, CirclePause, NotebookPen, Plus, Sparkles, Users } from 'lucide-react'
import { m, useIsPresent } from 'motion/react'
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useSearchParams } from 'react-router'
import { MilestoneCelebration } from '@/components/MilestoneCelebration'
import { DiagnosisList } from '@/components/DiagnosisCard'
import { ProgressionNotices } from '@/components/ProgressionSuggestion'
import { Celebration, HabitCard, type Panel } from '@/components/HabitCard'
import { Button, buttonVariants } from '@/components/ui/button'
import { db, useSettings } from '@/db'
import { buildToday, pendingDiagnoses, needsBackup, needsOnboarding, nextCutoff, summarizeIdentities, progressionSuggestions, type Log, type Time } from '@/domain'
import { cn, formatDay, identityName } from '@/lib/utils'
import { ScreenHeader } from '@/components/ScreenHeader'
import { StepMotion } from '@/components/transitions'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { Card, cardVariants } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'

function UndoToast({ log, onRedo, onClose }: { log?: Log; onRedo: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  useEffect(() => {
    if (!log) return
    const id = setTimeout(onClose, 5000)
    return () => clearTimeout(id)
  }, [log, onClose])
  useEffect(() => {
    if (!log) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [log, onClose])
  if (!log) return null
  return (
    <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted p-3 pl-4 text-foreground shadow-lg">
      <span className="min-w-0 flex-[1_1_10rem] text-base font-semibold">{t('today.removed')}</span>
      <Button variant="secondary" onClick={onRedo}>
        {t('today.redo')}
      </Button>
    </div>
  )
}

/**
 * Renders Today again at the next logical-day cutoff, so it rolls over to the next day on its own.
 * Nothing else on the screen changes with the minute: a clock ticking every minute re-evaluated every habit for nothing.
 * Also on coming back to the app: a sleeping phone pauses timers, so the cutoff's can fire hours late.
 */
function useDayRollover(dayCutoff?: Time): number {
  const [rollovers, setRollovers] = useState(0)
  useEffect(() => {
    if (!dayCutoff) return
    const rollOver = () => setRollovers((n) => n + 1)
    const onReturn = () => document.visibilityState === 'visible' && rollOver()
    const now = new Date()
    // One second of margin: right at the cutoff it's already the new day.
    const id = setTimeout(rollOver, nextCutoff(now, dayCutoff).getTime() - now.getTime() + 1000)
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      clearTimeout(id)
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [rollovers, dayCutoff])
  return rollovers
}

/**
 * Every log (votes count the whole history), with one live query per habit: a tap re-reads and re-watches only the tapped
 * habit's logs. A single query re-read years of logs on every tap, and Dexie re-watches each key a query returns.
 * `undefined` until every habit's logs have arrived; while the habits change, the previous logs stay.
 */
function useLogs(habitIds: string[] | undefined): Log[] | undefined {
  const key = habitIds?.join(',')
  const [logs, setLogs] = useState<Log[]>()
  const [error, setError] = useState<unknown>()
  // Layout, not passive: the logs wait for the habits, and a passive effect added a paint before they started loading.
  useLayoutEffect(() => {
    if (key === undefined) return
    const ids = key ? key.split(',') : []
    const byHabit = new Map<string, Log[]>()
    const publish = () => byHabit.size === ids.length && setLogs(ids.flatMap((id) => byHabit.get(id)!))
    const subscriptions = ids.map((id) =>
      liveQuery(() => db.logs.where('habitId').equals(id).toArray()).subscribe({
        next: (own) => (byHabit.set(id, own), publish()),
        error: (e: unknown) => setError(() => e),
      }),
    )
    publish()
    return () => subscriptions.forEach((s) => s.unsubscribe())
  }, [key])
  // Like `useLiveQuery`: a failed query throws while rendering, for the error boundary.
  if (error) throw error
  return logs
}

/** A destination in Today's bottom bar: a 32px icon box over its name, top-aligned so every name starts on the same line. */
const tab =
  'flex min-h-14 flex-col items-center justify-start gap-0.5 pt-1 rounded-md px-1 text-center text-xs leading-tight font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:focus-ring active:text-foreground'

export default function TodayScreen() {
  const { t, i18n } = useTranslation()
  const settings = useSettings()
  const step = useContext(StepMotion)
  const isPresent = useIsPresent()
  const rollovers = useDayRollover(settings?.dayCutoff)
  // The filter lives in the URL: it survives going to create a habit and coming back.
  const [params, setParams] = useSearchParams()
  const filterId = params.get('identity')
  const tables = useLiveQuery(async () => {
    const [habits, identities, celebratedMilestones, diagnoses, dismissedSuggestions] = await Promise.all([
      db.habits.toArray(),
      db.identities.toArray(),
      db.celebratedMilestones.toArray(),
      db.diagnoses.toArray(),
      db.dismissedSuggestions.toArray(),
    ])
    return { habits, identities, celebratedMilestones, diagnoses, dismissedSuggestions }
  })
  const logs = useLogs(tables?.habits.map((h) => h.id))
  const data = useMemo(() => tables && logs && { ...tables, logs }, [tables, logs])

  // A single open panel (menu or note) in the whole list.
  const [openPanel, setOpenPanel] = useState<{ habitId: string; panel: Panel }>()
  const [celebration, setCelebration] = useState<{ habitId: string; text: string; n: number }>()
  const closeCelebration = useCallback(() => setCelebration(undefined), [])
  const [undo, setUndo] = useState<{ habitId: string; log: Log; n: number }>()
  const closeUndo = useCallback(() => setUndo(undefined), [])
  const redoUndo = useCallback(async () => {
    if (undo) await db.logs.add(undo.log)
    setUndo(undefined)
  }, [undo])
  // "More from Pepita" stays on screen while open, even after its last item is handled: its confirmation lives inside.
  const [notesOpen, setNotesOpen] = useState(false)

  // Worked out once per data change, rollover or filter: opening a menu or the "+1 vote" toast also renders Today,
  // and summing years of votes again on each of those made every tap wait.
  const derived = useMemo(() => {
    if (!data || !settings || needsOnboarding(data)) return undefined
    // The instant of the data change or of the rollover.
    const now = new Date()
    const active = data.identities.filter((i) => !i.archived).sort((a, b) => a.order - b.order)
    const filter = active.find((i) => i.id === filterId)
    const today = buildToday({ ...data, now, settings, identityId: filter?.id })
    return {
      active,
      filter,
      today,
      // Votes never go down: the total counts archived habits and identities too.
      summaries: summarizeIdentities({ ...data, now, settings }),
      // Pending diagnoses sit above the habits, never folded away. A habit done today isn't asked "what happened?" yet.
      diagnoses: pendingDiagnoses(data).filter(({ habit }) => !today.habits.some((c) => c.done && c.habit.id === habit.id)),
      suggestions: progressionSuggestions({ ...data, now, settings }),
      backup: needsBackup({ settings, logs: data.logs, now }),
    }
    // `rollovers` isn't read: it's there so the cutoff recomputes with the new day's `now`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, settings, filterId, rollovers])

  if (!data || !settings) return <ScreenSkeleton />
  // Nothing of their own yet: start with onboarding.
  if (!derived) return <Navigate to="/onboarding" replace />
  const { active, filter, today, summaries, diagnoses, suggestions, backup } = derived
  const headingDate = formatDay(today.day, i18n.language, { day: 'numeric', month: 'long' })
  const votesOf = (id: string) => summaries.find((s) => s.identity.id === id)?.votes ?? 0
  const total = filter ? votesOf(filter.id) : summaries.reduce((n, s) => n + s.votes, 0)
  const n = (x: number) => x.toLocaleString(i18n.language)
  // What waits folded below the habits: suggestions, the backup reminder and the global pause. Diagnoses don't: they're the method's intervention.
  const more = suggestions.length > 0 || backup || !!today.globalPause

  return (
    // Bottom room for the bar and the "+1 vote" toast above it: neither covers the last link.
    <div className="space-y-8 pb-36">
      <ScreenHeader title={`${t('today.title')}, ${headingDate}`} />
      <header>
        {/* Not a live region: the "+1 vote" toast already announces each check-in. The big number is today's, the one a tap moves;
            the running total (it never goes down) is the caption. */}
        <div>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-5xl leading-none font-extrabold tracking-tight text-primary tabular-nums">{n(today.votes)}</span>
            <span className="text-lg font-semibold text-balance">
              {filter ? t('today.votesTodayFor', { count: today.votes, identity: identityName(filter, t) }) : t('today.votesToday', { count: today.votes })}
            </span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{t('today.total', { total: n(total) })}</p>
        </div>
      </header>

      <DiagnosisList items={diagnoses} bell />

      <section aria-label={t('today.list')} className="space-y-4">
        {active.length > 1 && (
          <label className="-mt-9 mb-1 flex min-h-11 items-center justify-end gap-1 text-sm text-muted-foreground">
            <span>{t('identities.filter')}</span>
            <span className="relative inline-flex items-center">
              <select
                value={filter?.id ?? ''}
                onChange={(e) => setParams(e.target.value ? { identity: e.target.value } : {}, { replace: true, preventScrollReset: true })}
                className="field-sizing-content min-h-11 cursor-pointer appearance-none rounded-md bg-transparent py-2 pr-6 pl-1 font-semibold text-foreground outline-none focus-visible:focus-ring [&>option]:bg-card"
              >
                <option value="">{t('identities.allShort')}</option>
                {active.map((i) => (
                  <option key={i.id} value={i.id}>
                    {identityName(i, t)}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-0.5 size-4 text-primary" />
            </span>
          </label>
        )}

        {today.habits.length === 0 ? (
          <Card className="p-6 text-center">
            <EmptyState
              action={
                <Link to={filter ? `/new?identity=${filter.id}` : '/new'} className={cn(buttonVariants({ variant: 'secondary' }), 'w-full')}>
                  <Plus aria-hidden />
                  {t('today.new')}
                </Link>
              }
            >
              {t(filter ? 'identities.filterEmpty' : 'today.empty')}
            </EmptyState>
          </Card>
        ) : (
        <ul className="space-y-2">
            {today.habits.map((card) => (
              <li key={card.habit.id}>
                <HabitCard
                  card={card}
                  logs={data.logs}
                  settings={settings}
                  panel={openPanel?.habitId === card.habit.id ? openPanel.panel : undefined}
                  open={(panel) => {
                    // Every tap closes panels: with none open, setting state anyway rendered Today again mid-tap.
                    if (panel || openPanel) setOpenPanel(panel && { habitId: card.habit.id, panel })
                  }}
                  celebrate={() =>
                    setCelebration((c) => ({
                      habitId: card.habit.id,
                      text: t('today.celebration', { identity: identityName(card.identity, t) }),
                      n: (c?.n ?? 0) + 1,
                    }))
                  }
                  onUndo={(log) => setUndo({ habitId: card.habit.id, log, n: Date.now() })}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {(more || notesOpen) && (
        <details open={notesOpen} onToggle={(e) => setNotesOpen(e.currentTarget.open)} className={cardVariants({ padding: 'none', className: 'group' })}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-2 font-semibold outline-none focus-visible:focus-ring-inset [&::-webkit-details-marker]:hidden">
            <Sparkles aria-hidden className="size-5 shrink-0 text-primary" />
            <span className="flex-1">{t('today.more')}</span>
            <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-4 border-t p-4">
            {today.globalPause && (
              <p className="flex items-start gap-3">
                <CirclePause aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                {t('pauses.global.notice', { date: formatDay(today.globalPause.end, i18n.language) })}
              </p>
            )}
            <ProgressionNotices items={suggestions} />
            {backup && (
              <div className="space-y-3">
                <p>{t('backups.notice')}</p>
                <Link to="/settings" className={buttonVariants({ variant: 'secondary', className: 'w-full' })}>
                  {t('backups.noticeAction')}
                </Link>
              </div>
            )}
          </div>
        </details>
      )}

      {/* Always at hand, however long the list: the two places Today leads to and a new habit, by the thumb.
          On the page itself, not in the screen: the screen moves while it changes, and a fixed bar inside something
          moving loses the bottom edge. It follows the screen's change instead, and goes inert with it. */}
      {today.habits.length > 0 &&
        createPortal(
          <m.nav
            aria-label={t('today.title')}
            style={step}
            inert={!isPresent}
            className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 pb-[max(0.25rem,calc(env(safe-area-inset-bottom)-0.75rem))] backdrop-blur-sm print:hidden"
          >
            <div className="mx-auto grid max-w-md grid-cols-3 gap-1 px-2 py-1.5">
              <Link to="/identities" className={tab}>
                <span className="grid size-8 place-items-center">
                  <Users aria-hidden className="size-6" />
                </span>
                {t('identities.title')}
              </Link>
              <Link to="/review" className={tab}>
                <span className="grid size-8 place-items-center">
                  <NotebookPen aria-hidden className="size-6" />
                </span>
                {t('review.title')}
              </Link>
              <Link to={filter ? `/new?identity=${filter.id}` : '/new'} className={cn(tab, 'group text-primary hover:text-primary')}>
                <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground pressable group-active:scale-[0.94]">
                  <Plus aria-hidden className="size-5" />
                </span>
                {t('today.new')}
              </Link>
            </div>
          </m.nav>,
        document.body,
      )}

      {/* The floating layers share one stack at the bottom, by the thumb: the milestone above the "+1 vote" toast,
          and neither over the votes they celebrate. The stack is capped to the screen; with large text the milestone
          shrinks and scrolls inside, the toast keeps its size. */}
      <div
        className={cn(
          'pointer-events-none fixed inset-x-4 z-20 mx-auto flex max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-w-md flex-col gap-2',
          // Above the bottom bar when it's there.
          today.habits.length > 0 ? 'bottom-[calc(env(safe-area-inset-bottom)+5rem)]' : 'bottom-[max(1rem,env(safe-area-inset-bottom))]',
        )}
      >
        <MilestoneCelebration summaries={summaries} />
        <Celebration
          text={celebration?.text}
          animationKey={celebration?.n ?? 0}
          onClose={closeCelebration}
          onAddNote={() => {
            if (celebration) setOpenPanel({ habitId: celebration.habitId, panel: 'note' })
            setCelebration(undefined)
          }}
        />
        <UndoToast log={undo?.log} onRedo={redoUndo} onClose={closeUndo} />
      </div>
    </div>
  )
}
