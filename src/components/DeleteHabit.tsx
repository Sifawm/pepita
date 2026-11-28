import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { deleteHabit, db } from '@/db'
import type { Habit } from '@/domain'
import { focusById } from '@/lib/utils'

/**
 * Deleting is forever: it asks for explicit confirmation in place, a group named by its question, with focus on the safe
 * option. Escape cancels too.
 */
export function DeleteHabit({ habit, onDelete }: { habit: Habit; onDelete?: () => void }) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)
  const logs = useLiveQuery(() => db.logs.where('habitId').equals(habit.id).count(), [habit.id])
  const titleId = `delete-${habit.id}-title`
  const textId = `delete-${habit.id}-text`

  if (!confirming)
    return (
      <Button id={`delete-${habit.id}`} variant="destructive-ghost" onClick={() => setConfirming(true)}>
        {t('habit.delete')}
        <span className="sr-only">{habit.name}</span>
      </Button>
    )
  const cancel = () => (setConfirming(false), focusById(`delete-${habit.id}`))
  return (
    <Card role="group" aria-labelledby={titleId} aria-describedby={textId} onKeyDown={(e) => e.key === 'Escape' && cancel()} className="space-y-3">
      <h3 id={titleId} className="text-lg font-bold">
        {t('habit.deleteTitle', { name: habit.name })}
      </h3>
      <p id={textId}>{t('habit.deleteText', { count: logs ?? 0 })}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant="destructive"
          onClick={async () => {
            await deleteHabit(habit.id)
            onDelete?.()
          }}
        >
          {t('habit.deleteConfirm')}
        </Button>
        <Button variant="secondary" autoFocus onClick={cancel}>
          {t('habit.cancel')}
        </Button>
      </div>
    </Card>
  )
}
