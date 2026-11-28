import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { GlobalPause } from '@/components/Pauses'
import { RemindersSection } from '@/components/Reminders'
import BackupSection, { RestoreBackup } from '@/components/BackupSection'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { saveSettings, useSettings } from '@/db'
import { LanguageSelect } from '@/screens/Onboarding'
import { ScreenHeader } from '@/components/ScreenHeader'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { SectionHeading } from '@/components/ui/section-heading'

export default function SettingsScreen() {
  const { t } = useTranslation()
  const settings = useSettings()
  if (!settings) return <ScreenSkeleton />

  return (
    <div className="space-y-8">
      <ScreenHeader title={t('settings.title')} />
      {/* Every block under its own heading; what replaces data goes last, apart. */}
      <section aria-labelledby="day-title" className="space-y-2">
        <SectionHeading id="day-title">
          {t('settings.day')}
        </SectionHeading>
        <Label htmlFor="day-cutoff">{t('settings.dayCutoff')}</Label>
        <Input
          id="day-cutoff"
          type="time"
          className="w-36"
          value={settings.dayCutoff}
          aria-describedby="day-cutoff-help"
          // Empty while half-typed: only a complete time is saved.
          onChange={async (e) => {
            if (e.target.value) await saveSettings({ dayCutoff: e.target.value })
          }}
        />
        <p id="day-cutoff-help" className="text-sm text-muted-foreground">
          {t('settings.dayCutoffHelp', { time: settings.dayCutoff })}
        </p>
      </section>
      <section aria-labelledby="language-title" className="space-y-3">
        <SectionHeading id="language-title">
          {t('settings.language')}
        </SectionHeading>
        <LanguageSelect labelledBy="language-title" />
      </section>
      <GlobalPause />
      <RemindersSection />
      <BackupSection />
      <section aria-labelledby="onboarding" className="space-y-3">
        <SectionHeading id="onboarding">
          {t('onboarding.title')}
        </SectionHeading>
        <p className="text-muted-foreground">{t('onboarding.repeatHelp')}</p>
        <Link to="/onboarding" className={buttonVariants({ variant: 'secondary', className: 'w-full' })}>
          {t('onboarding.repeat')}
        </Link>
      </section>
      <RestoreBackup />
    </div>
  )
}
