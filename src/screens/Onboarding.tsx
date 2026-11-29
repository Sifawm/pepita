import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Download, Share, Sparkles, SquarePlus } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { RestoreBackup } from '@/components/BackupSection'
import { Step } from '@/components/motion'
import { ScreenHeader } from '@/components/ScreenHeader'
import { useDirection } from '@/components/transitions'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { SectionHeading } from '@/components/ui/section-heading'
import { cardVariants } from '@/components/ui/card'
import { withId, db, saveSettings, useSettings } from '@/db'
import { newIdentity, newHabit, nextOrder, tap, type LanguageCode, type Habit, type Identity, type Log } from '@/domain'
import { haptic } from '@/lib/haptics'
import { isIos, isInstalled, install, useInstallPrompt, usePersistentStorage } from '@/lib/install'
import { cn, focusById } from '@/lib/utils'
import { Wizard } from '@/screens/HabitWizard'

/** Languages are named in their own language. */
const LANGUAGE_NAMES: Record<LanguageCode, string> = { es: 'Español', en: 'English' }

/** In order: going to a later stage is forward, to an earlier one back. */
const STAGES = ['install', 'language', 'identity', 'habit', 'log', 'done'] as const
type Stage = (typeof STAGES)[number]

/**
 * Onboarding: language → identity → a habit → log it today → install (where the browser can) and protect the data.
 * On iPhone/iPad installing comes first: the installed app doesn't see the browser's data, so anything created
 * before installing would have to be created again.
 * Today brings people here when there's no data (`needsOnboarding`); Settings lets them repeat it.
 * Nothing is saved until the habit is created (except the chosen language): if abandoned earlier, it shows up again.
 */
export default function OnboardingScreen() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const [identities, habits] = await Promise.all([db.identities.orderBy('order').toArray(), db.habits.orderBy('order').toArray()])
    return { identities, habits }
  })
  const installFirst = isIos() && !isInstalled()
  const [stage, setStage] = useState<Stage>(installFirst ? 'install' : 'language')
  const [identity, setIdentity] = useState('')
  const [habit, setHabit] = useState<Habit>()
  const [voted, setVoted] = useState(false)
  const direction = useDirection(STAGES.indexOf(stage))

  if (!data || !settings) return <ScreenSkeleton />
  const general = data.identities.find((i) => i.isGeneral)!

  // Each stage moves like a screen: forward, or back to an earlier one.
  const content = (() => {
    if (stage === 'habit')
      return (
        <Wizard
          initial={{ name: '', identityId: general.id, type: 'yes_no', frequency: { type: 'times_per_period', times: 1, period: 'day' } }}
          identities={data.identities}
          habits={data.habits}
          // The minimum for the first vote: what, minimum version, when and where. The rest, whenever they like.
          steps={['name', 'versions', 'intention']}
          title={t('onboarding.habit')}
          onBack={() => setStage('identity')}
          onSave={async (draft) => {
            await db.transaction('rw', db.identities, db.habits, async () => {
              const fresh = newIdentity(identity, await db.identities.toArray())
              const own = fresh.name ? withId<Identity>(fresh) : undefined
              if (own) await db.identities.add(own)
              const h = withId<Habit>(newHabit({ ...draft, identityId: own?.id ?? general.id, order: nextOrder(await db.habits.toArray()) }, new Date(), settings))
              await db.habits.add(h)
              setHabit(h)
            })
            // Moving on without touching the language accepts the suggested one: it's saved in Settings (and in the backup).
            await saveSettings({ language: i18n.resolvedLanguage as LanguageCode })
          }}
          onFinish={() => setStage('log')}
        />
      )

    const logFirst = async () => {
      if (!habit) return
      const action = tap({ habit, logs: [], now: new Date(), settings })
      if (action.type === 'log') {
        await db.logs.add(withId<Log>(action.log))
        haptic('minimum')
      }
      setVoted(true)
      setStage('done')
    }

    switch (stage) {
      case 'install':
        return (
          <OnboardingStep
            key="install"
            title={t('onboarding.install.title')}
            help={t('onboarding.install.ios.help')}
            extra={
              <Button type="button" variant="secondary" onClick={() => setStage('language')}>
                {t('onboarding.install.ios.browser')}
              </Button>
            }
          >
            <IosInstallSteps />
          </OnboardingStep>
        )
      case 'language':
        return (
          <OnboardingStep
            key="language"
            title={t('onboarding.language.title')}
            help={t('onboarding.language.help')}
            onNext={() => setStage('identity')}
            onBack={installFirst ? () => setStage('install') : undefined}
            extra={<RestoreHere />}
          >
            <LanguagePicker />
          </OnboardingStep>
        )
      case 'identity':
        return (
          <OnboardingStep
            key="identity"
            title={t('onboarding.identity.title')}
            help={t('onboarding.identity.help')}
            onNext={() => setStage('habit')}
            onNotNow={() => {
              setIdentity('')
              setStage('habit')
            }}
            onBack={() => setStage('language')}
          >
            <Input aria-labelledby="stage-title" value={identity} onChange={(e) => setIdentity(e.target.value)} placeholder={t('identities.example')} autoComplete="off" />
          </OnboardingStep>
        )
      case 'log':
        return (
          <OnboardingStep key="log" title={t('onboarding.log.title')} help={t('onboarding.log.help')} onNotNow={() => setStage('done')}>
            {/* The same gesture as on Today: tapping logs the minimum version. */}
            <Button type="button" className="min-h-16 w-full text-lg" onClick={logFirst}>
              {t('today.minimum', { text: habit?.minimumVersion || habit?.name })}
            </Button>
          </OnboardingStep>
        )
      case 'done': {
        // On iPhone/iPad it was offered first (installing now would lose what was just created); installed, no need.
        const offerInstall = !isIos() && !isInstalled()
        return (
          <OnboardingStep
            key="done"
            title={t(offerInstall ? 'onboarding.install.title' : 'onboarding.done.title')}
            help={t(offerInstall ? 'onboarding.install.help' : 'onboarding.done.help')}
            onNext={() => navigate('/')}
            nextLabel={t('onboarding.start')}
          >
            {voted && (
              <p className="rounded-lg bg-primary p-3 text-lg font-bold text-primary-foreground">
                {t('today.celebration', { identity: identity.trim() || t('identity.general') })}
              </p>
            )}
            {offerInstall && <InstallOffer />}
            <StorageStatus />
          </OnboardingStep>
        )
      }
    }
  })()
  return (
    // `relative`: the leaving stage is lifted out of the flow onto it, so both stages move at once. `propagate`: when
    // onboarding itself leaves, so does its stage, title included (one h1 in the header).
    <div className="relative">
      <AnimatePresence mode="popLayout" initial={false} custom={direction} propagate>
        <Step key={stage} direction={direction}>
          {content}
        </Step>
      </AnimatePresence>
    </div>
  )
}

/** One onboarding step: focused title, Pepita's tip, content and buttons. */
function OnboardingStep({
  title,
  help,
  children,
  onNext,
  nextLabel,
  onNotNow,
  onBack,
  extra,
}: {
  title: string
  help: string
  children: ReactNode
  onNext?: () => void
  nextLabel?: string
  onNotNow?: () => void
  onBack?: () => void
  extra?: ReactNode
}) {
  const { t } = useTranslation()
  // Each step mounts anew (`key`): focus goes to its title (the page's h1, in the header) so the screen reader announces it.
  useEffect(() => focusById('stage-title'), [])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onNext?.()
  }
  return (
    <form onSubmit={submit} className="space-y-8">
      {/* One title per screen, and it names the step; "First steps" is only its label. */}
      <ScreenHeader title={title} id="stage-title" onBack={onBack} />
      <header className="space-y-3">
        <p className="text-sm font-semibold text-primary">{t('onboarding.title')}</p>
        <p className="flex gap-2 rounded-lg bg-accent p-3 text-accent-foreground">
          <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>
            <span className="sr-only">{t('wizard.pepita')} </span>
            {help}
          </span>
        </p>
      </header>
      <section className="space-y-4">{children}</section>
      <div className="flex flex-col gap-3">
        {onNext && <Button type="submit">{nextLabel ?? t('wizard.next')}</Button>}
        {onNotNow && (
          <Button type="button" variant="secondary" onClick={onNotNow}>
            {t('wizard.notNow')}
          </Button>
        )}
        {extra}
      </div>
    </form>
  )
}

/** Switches the whole app and saves the choice in Settings. */
function useChooseLanguage() {
  const { i18n } = useTranslation()
  return async (code: LanguageCode) => (void i18n.changeLanguage(code), await saveSettings({ language: code }))
}

/**
 * Choose the language, as cards: suggests the browser's (i18next detects it) and, on choosing, switches the whole app and
 * saves it in Settings. Settings has its own compact `LanguageSelect`: it can be changed at any time.
 */
function LanguagePicker() {
  const { t, i18n } = useTranslation()
  const choose = useChooseLanguage()
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">{t('onboarding.language.title')}</legend>
      {Object.entries(LANGUAGE_NAMES).map(([code, name]) => (
        <label
          key={code}
          lang={code}
          className={cardVariants({ padding: 'inline', className: 'flex min-h-11 cursor-pointer items-center gap-3 text-lg font-semibold has-[:checked]:selected has-[:focus-visible]:focus-ring' })}
        >
          <input
            type="radio"
            name="language"
            value={code}
            checked={i18n.resolvedLanguage === code}
            onChange={() => choose(code as LanguageCode)}
            className="size-5 accent-primary outline-none"
          />
          {name}
        </label>
      ))}
    </fieldset>
  )
}

/** The language as a single row, for Settings: a setting changed once in a while doesn't need a screen of cards. */
export function LanguageSelect({ labelledBy }: { labelledBy: string }) {
  const { i18n } = useTranslation()
  const choose = useChooseLanguage()
  return (
    <Select aria-labelledby={labelledBy} value={i18n.resolvedLanguage} onChange={(e) => choose(e.target.value as LanguageCode)}>
      {Object.entries(LANGUAGE_NAMES).map(([code, name]) => (
        <option key={code} value={code} lang={code}>
          {name}
        </option>
      ))}
    </Select>
  )
}

/**
 * Changing phones: the backup is restored right here, folded under the language, without leaving onboarding for
 * Settings (whose "back" would bring them straight back). Once it's in, Today.
 */
function RestoreHere() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <details className="group">
      <summary className={buttonVariants({ variant: 'ghost', className: 'w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden' })}>
        {t('onboarding.language.backup')}
        <ChevronDown aria-hidden className="text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      <RestoreBackup onRestored={() => navigate('/', { replace: true })} />
    </details>
  )
}

/** Where the browser offers it, its native prompt; elsewhere, a pointer to its menu. */
function InstallOffer() {
  const { t } = useTranslation()
  const prompt = useInstallPrompt()
  return prompt ? (
    <Button type="button" variant="secondary" className="w-full" onClick={install}>
      <Download aria-hidden />
      {t('onboarding.install.button')}
    </Button>
  ) : (
    <p>{t('onboarding.install.menu')}</p>
  )
}

/** Whether the browser promised to keep the data even when it runs low on space. */
function StorageStatus() {
  const { t } = useTranslation()
  const persistent = usePersistentStorage()
  if (persistent === undefined) return null
  return (
    <p className={cn(!persistent && 'text-muted-foreground')}>
      {t(persistent === null ? 'backups.persistentUnavailable' : persistent ? 'backups.persistentYes' : 'backups.persistentNo')}
    </p>
  )
}

/** iPhone/iPad: no install prompt, it's installed by hand from Share (in any browser, all of them are WebKit). */
function IosInstallSteps() {
  const { t } = useTranslation()
  const step = 'flex items-start gap-3'
  return (
    <div className="space-y-4">
      {/* Under the step's own h2. */}
      <SectionHeading as="h3">{t('onboarding.install.ios.title')}</SectionHeading>
      <ol className="space-y-3">
        <li className={step}>
          <Share aria-hidden className="size-6 shrink-0 text-primary" />
          <span>{t('onboarding.install.ios.share')}</span>
        </li>
        <li className={step}>
          <SquarePlus aria-hidden className="size-6 shrink-0 text-primary" />
          <span>{t('onboarding.install.ios.add')}</span>
        </li>
        <li className={step}>
          <Sparkles aria-hidden className="size-6 shrink-0 text-primary" />
          <span>{t('onboarding.install.ios.open')}</span>
        </li>
      </ol>
      <p className="text-sm text-muted-foreground">{t('onboarding.install.ios.why')}</p>
    </div>
  )
}
