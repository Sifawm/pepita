import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ArchiveRestore, CalendarDays, Check, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { SeriesChart } from '@/components/SeriesChart'
import { Button, buttonVariants } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { RenameIdentity } from '@/screens/Identities'
import { db, useSettings } from '@/db'
import { logicalDay, MILESTONES, summarizeIdentities } from '@/domain'
import { cn, focusById, formatDay, identityName } from '@/lib/utils'
import { ScreenHeader } from '@/components/ScreenHeader'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { SectionHeading } from '@/components/ui/section-heading'
import { cardVariants } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'

/** An identity's detail: accumulated votes curve, milestones and its habits. Editing (rename, archive) lives in the header. */
export default function IdentityDetailScreen() {
  const { t, i18n } = useTranslation()
  const { id = '' } = useParams()
  const [editing, setEditing] = useState(false)
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const identity = await db.identities.get(id)
    const habits = await db.habits.where('identityId').equals(id).toArray()
    const logs = await db.logs.where('habitId').anyOf(habits.map((h) => h.id)).toArray()
    return { identity, habits, logs }
  }, [id])

  if (!data || !settings) return <ScreenSkeleton />
  const { identity, habits } = data
  if (!identity)
    return (
      <>
        <ScreenHeader title={t('identityDetail.notFound')} />
        <p className="text-muted-foreground">{t('identityDetail.notFoundHelp')}</p>
      </>
    )

  const now = new Date()
  const [summary] = summarizeIdentities({ ...data, identities: [identity], now, settings })
  const next = MILESTONES.find((m) => m > summary.votes)
  const sorted = [...habits].sort((a, b) => Number(a.archived) - Number(b.archived) || a.order - b.order)
  const long = { day: 'numeric', month: 'long', year: 'numeric' } as const
  const closeEditing = () => (setEditing(false), focusById('edit-identity'))
  const toggleArchived = async () => (await db.identities.update(identity.id, { archived: !identity.archived }), closeEditing())

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <ScreenHeader
          title={identityName(identity, t)}
          action={
            <Button
              id="edit-identity"
              variant="ghost"
              size="icon"
              className="text-primary"
              aria-label={t('identities.edit')}
              aria-expanded={editing}
              onClick={() => setEditing(!editing)}
            >
              <Pencil aria-hidden />
            </Button>
          }
        />
        <p className="text-lg font-semibold text-primary">{t('identities.votes', { count: summary.votes })}</p>
        <Notice className="font-normal text-muted-foreground">{identity.archived && t('identityDetail.archivedNotice')}</Notice>
        {/* Its edits, in place: the same rename as in the list, and archiving ("General" can't: habits without an identity go there). */}
        {editing && (
          <div className="space-y-2">
            <RenameIdentity identity={identity} onDone={closeEditing} />
            {!identity.isGeneral && (
              <Button variant="secondary" className="w-full" onClick={toggleArchived}>
                {identity.archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
                {t(identity.archived ? 'identities.restore' : 'identities.archive')}
              </Button>
            )}
          </div>
        )}
      </header>

      <section aria-labelledby="curve" className="space-y-4">
        <SectionHeading id="curve">
          {t('identityDetail.curve')}
        </SectionHeading>
        {summary.series.length ? (
          <SeriesChart
            points={summary.series.map((p) => ({ day: p.day, value: p.votes }))}
            end={logicalDay(now, settings.dayCutoff)}
            summary={t('identityDetail.curveSummary', {
              count: summary.votes,
              from: formatDay(summary.series[0].day, i18n.language, long),
            })}
            columns={[t('identityDetail.dayColumn'), t('identityDetail.votesColumn')]}
          />
        ) : (
          <EmptyState>{t('identityDetail.noVotes')}</EmptyState>
        )}
      </section>

      <section aria-labelledby="milestones" className="space-y-4">
        <SectionHeading id="milestones">
          {t('milestones.title')}
        </SectionHeading>
        {summary.milestones.length > 0 && (
          <ul className="space-y-2">
            {summary.milestones.map((m) => (
              <li key={m.threshold} className="flex items-center gap-3">
                <Check aria-hidden className="size-5 shrink-0 text-primary" />
                <span>{t('milestones.reached', { count: m.threshold, date: formatDay(m.day, i18n.language, long) })}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted-foreground">{next ? t('milestones.next', { count: next, remaining: next - summary.votes }) : t('milestones.all')}</p>
      </section>

      <section aria-labelledby="habits" className="space-y-4">
        <SectionHeading id="habits">
          {t('identityDetail.habits')}
        </SectionHeading>
        {sorted.length === 0 ? (
          <EmptyState>{t('identityDetail.noHabits')}</EmptyState>
        ) : (
          <ul className="space-y-3">
            {sorted.map((h) => (
              <li key={h.id} className={cardVariants({ className: 'space-y-1' })}>
                <p className="text-lg font-semibold break-words">
                  {h.name}
                  {h.archived && <span className="ml-2 text-sm font-normal text-muted-foreground">{t('identityDetail.archived')}</span>}
                </p>
                <div className="flex flex-wrap gap-1">
                  <Link to={`/habit/${h.id}`} className={buttonVariants({ variant: 'ghost' })}>
                    <CalendarDays aria-hidden />
                    {t('identityDetail.calendar')}
                    <span className="sr-only">{h.name}</span>
                  </Link>
                  {!h.archived && (
                    <Link to={`/habit/${h.id}/edit`} className={buttonVariants({ variant: 'ghost' })}>
                      <Pencil aria-hidden />
                      {t('identityDetail.edit')}
                      <span className="sr-only">{h.name}</span>
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {!identity.archived && (
          <Link to={`/new?identity=${identity.id}`} className={cn(buttonVariants({ variant: 'secondary' }), 'w-full')}>
            {t('today.new')}
          </Link>
        )}
      </section>
    </div>
  )
}
