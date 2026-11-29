import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SectionHeading } from '@/components/ui/section-heading'
import { Notice } from '@/components/ui/notice'
import { saveSettings, readAllData, replaceAllData, useSettings } from '@/db'
import { logicalDay, exportBackup, importBackup, backupStamp, logsCsv, type AppData, type ImportError } from '@/domain'
import { usePersistentStorage } from '@/lib/install'
import { download } from '@/lib/utils'

/** Local `YYYY-MM-DD` for the file name. */
const localToday = (now: Date) => logicalDay(now, '00:00')

export default function BackupSection() {
  const { t, i18n } = useTranslation()
  const settings = useSettings()
  const persistent = usePersistentStorage()
  const [notice, setNotice] = useState('')

  const exportJson = async () => {
    const now = new Date()
    download(`pepita-${localToday(now)}.json`, [exportBackup(await readAllData(), now)], 'application/json')
    // The same stamp the file carries.
    await saveSettings(backupStamp(now))
    setNotice(t('backups.exported'))
  }

  const exportCsv = async () => {
    // The BOM makes spreadsheets read accented characters correctly.
    download(`pepita-logs-${localToday(new Date())}.csv`, ['﻿', logsCsv(await readAllData())], 'text/csv;charset=utf-8')
  }

  const last = settings?.lastBackup
    ? t('backups.last', {
        date: new Date(settings.lastBackup).toLocaleString(i18n.language, { dateStyle: 'long', timeStyle: 'short' }),
      })
    : t('backups.none')

  return (
    <section aria-labelledby="backups-title" className="space-y-4">
      <SectionHeading id="backups-title">
        {t('backups.title')}
      </SectionHeading>
      <p className="text-muted-foreground">{t('backups.intro')}</p>
      {settings && <p>{last}</p>}

      <div className="flex flex-col gap-3">
        <Button onClick={exportJson}>
          <Download aria-hidden />
          {t('backups.exportJson')}
        </Button>
        <Button variant="secondary" onClick={exportCsv}>
          <FileSpreadsheet aria-hidden />
          {t('backups.exportCsv')}
        </Button>
      </div>

      <Notice>{notice}</Notice>

      {/* A section of its own inside this one: 32px above, like any other. */}
      <SectionHeading className="pt-4">{t('backups.storage')}</SectionHeading>
      {persistent !== undefined && <p>{t(persistent === null ? 'backups.persistentUnavailable' : persistent ? 'backups.persistentYes' : 'backups.persistentNo')}</p>}
    </section>
  )
}

/**
 * Restoring replaces everything: it lives apart, at the end of Settings, away from the buttons that only save; onboarding
 * offers it too (`onRestored`: where to go next). Nothing changes until the confirmation, a modal that has to be read.
 * Its buttons are `type="button"`: in onboarding it sits inside the step's form.
 */
export function RestoreBackup({ onRestored }: { onRestored?: () => void }) {
  const { t } = useTranslation()
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<ImportError>()
  const [pending, setPending] = useState<AppData>()
  const [notice, setNotice] = useState('')

  const onFileChosen = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so the same file can be chosen again
    if (!file) return
    setNotice('')
    const result = importBackup(await file.text())
    setError(result.ok ? undefined : result.error)
    setPending(result.ok ? result.data : undefined)
  }

  const replace = async () => {
    if (!pending) return
    await replaceAllData(pending)
    setPending(undefined)
    setNotice(t('backups.imported'))
    onRestored?.()
  }

  return (
    <section aria-labelledby="restore-title" className="space-y-4 border-t pt-6">
      <SectionHeading id="restore-title">
        {t('backups.restoreTitle')}
      </SectionHeading>
      <p id="import-help" className="text-muted-foreground">
        {t('backups.importHelp')}
      </p>
      <Button type="button" variant="destructive-ghost" className="w-full" onClick={() => fileInput.current?.click()} aria-describedby="import-help">
        <Upload aria-hidden />
        {t('backups.import')}
      </Button>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onFileChosen} />

      {error && (
        <p role="alert" className="rounded-lg border border-destructive p-4">
          {t(`backups.error.${error.reason}`, { path: 'path' in error ? error.path : '' })} {t('backups.unchanged')}
        </p>
      )}

      <AnimatePresence>
      {pending && (
        <ConfirmDialog
          title={t('backups.confirmTitle')}
          text={t('backups.confirmText', {
            habits: t('backups.habits', { count: pending.habits.length }),
            logs: t('backups.logs', { count: pending.logs.length }),
          })}
          onCancel={() => setPending(undefined)}
        >
          <Button type="button" variant="destructive" onClick={replace}>
            {t('backups.confirm')}
          </Button>
          {/* Focus starts on the safe option. */}
          <Button type="button" variant="secondary" data-autofocus onClick={() => setPending(undefined)}>
            {t('backups.cancel')}
          </Button>
        </ConfirmDialog>
      )}
      </AnimatePresence>

      <Notice>{notice}</Notice>
    </section>
  )
}
