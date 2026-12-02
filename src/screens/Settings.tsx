import { Archive } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { GlobalPause } from '@/components/Pauses'
import { RemindersSection } from '@/components/Reminders'
import BackupSection, { RestoreBackup } from '@/components/BackupSection'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HabitCard } from '@/components/HabitCard'
import { saveSettings, useSettings } from '@/db'
import { CARD_STYLES, type Settings } from '@/domain'
import { LanguageSelect } from '@/screens/Onboarding'
import { ScreenHeader } from '@/components/ScreenHeader'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { SectionHeading } from '@/components/ui/section-heading'

/** A made-up habit halfway through its week, drawn as Today would with these settings. */
function CardPreview({ settings }: { settings: Settings }) {
  const { t } = useTranslation()
  const today = new Date().toISOString().slice(0, 10)
  const createdAt = new Date().toISOString()
  const card = {
    habit: {
      id: 'card-preview',
      createdAt,
      identityId: 'card-preview',
      name: t('settings.cardPreview.name'),
      type: 'yes_no',
      frequency: { type: 'times_per_period', times: 3, period: 'week' },
      startDate: today,
      archived: false,
      order: 0,
    },
    identity: { id: 'card-preview', createdAt, name: t('settings.cardPreview.identity'), isGeneral: false, archived: false, order: 0 },
    logs: [],
    done: false,
    votesToday: 0,
    period: { start: today, end: today, required: 3, progress: 1, status: 'in_progress' },
    relapses: [],
    recovering: false,
    streak: { current: 5, best: 12 },
    phrase: { when: { time: '07:30' }, where: t('settings.cardPreview.where'), what: t('settings.cardPreview.what') },
  } satisfies Parameters<typeof HabitCard>[0]['card']
  return (
    <div inert>
      <HabitCard card={card} logs={[]} settings={settings} open={() => {}} celebrate={() => {}} />
    </div>
  )
}

export default function SettingsScreen() {
  const { t } = useTranslation()
  const settings = useSettings()
  if (!settings) return <ScreenSkeleton />

  return (
    <div className="space-y-8">
      <ScreenHeader title={t('settings.title')} />
      {/* Every block under its own heading; what replaces data goes last, apart. */}
      <section aria-labelledby="day-title" className="space-y-4">
        <SectionHeading id="day-title">
          {t('settings.day')}
        </SectionHeading>
        {/* A field keeps its label and help close (8px); the section's blocks sit 16px apart. */}
        <div className="space-y-2">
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
        </div>
      </section>
      <section aria-labelledby="language-title" className="space-y-4">
        <SectionHeading id="language-title">
          {t('settings.language')}
        </SectionHeading>
        <LanguageSelect labelledBy="language-title" />
      </section>
      <fieldset className="space-y-2">
        <legend className="mb-4">
          <SectionHeading>{t('settings.cardStyle')}</SectionHeading>
        </legend>
        {CARD_STYLES.map((style) => (
          <label
            key={style}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 has-[:checked]:selected has-[:focus-visible]:focus-ring"
          >
            <input
              type="radio"
              name="card-style"
              className="mt-0.5 size-5 shrink-0 accent-primary outline-none"
              checked={(settings.cardStyle ?? 'full') === style}
              onChange={() => saveSettings({ cardStyle: style })}
            />
            <span>
              <span className="block font-semibold">{t(`settings.cardStyles.${style}`)}</span>
              <span className="block text-sm text-muted-foreground">{t(`settings.cardStyles.${style}Help`)}</span>
            </span>
          </label>
        ))}
        {/* What the chosen style looks like, without leaving for Today. Just a picture: nothing in it can be pressed. */}
        <div className="space-y-2 pt-2">
          <p className="text-sm text-muted-foreground">{t('settings.cardPreview.title')}</p>
          <CardPreview settings={settings} />
        </div>
      </fieldset>
      <GlobalPause />
      <RemindersSection />
      <BackupSection />
      <section aria-labelledby="archived-title" className="space-y-4">
        <SectionHeading id="archived-title">{t('archived.title')}</SectionHeading>
        <p className="text-muted-foreground">{t('archived.intro')}</p>
        <Link to="/archived" className={buttonVariants({ variant: 'secondary', className: 'w-full' })}>
          <Archive aria-hidden />
          {t('archived.open')}
        </Link>
      </section>
      <section aria-labelledby="onboarding" className="space-y-4">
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
