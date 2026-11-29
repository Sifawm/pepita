import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ArchiveRestore, ChevronDown, Sparkles } from 'lucide-react'
import { AnimatePresence, useIsPresent } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlocker, useNavigate, useParams, useSearchParams, type Blocker } from 'react-router'
import { DeleteHabit } from '@/components/DeleteHabit'
import { QuantitativeFields } from '@/components/QuantitativeInputs'
import { FrequencyPicker } from '@/components/FrequencyPicker'
import { Step } from '@/components/motion'
import { ScreenHeader, StepProgress, useBackToOrigin } from '@/components/ScreenHeader'
import { useDirection } from '@/components/transitions'
import { Button } from '@/components/ui/button'
import { useFormError } from '@/components/ui/form-error'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { SectionHeading } from '@/components/ui/section-heading'
import { cardVariants } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { withId, db, useSettings } from '@/db'
import { possibleAnchors, editHabit, intentionPhrase, newHabit, nextOrder, type HabitFields, type When, type Habit, type Identity, type Intention, type InverseLaws, type HabitType } from '@/domain'
import { focusById, identityName, phraseText } from '@/lib/utils'

/** The inverse laws go loose: each one is a step that can be skipped on its own. */
type Draft = Omit<HabitFields, 'inverseLaws'> & InverseLaws & { type: HabitType }
interface StepProps {
  draft: Draft
  update: (changes: Partial<Draft>) => void
  identities: Identity[]
  /** The type is only chosen on creation: changing it would reinterpret the whole history. */
  editing: boolean
  /** Every habit (to name the anchor in the phrase). */
  habits: Habit[]
  /** The ones that can be its anchor: active and not closing a cycle. */
  anchors: Habit[]
  /** Id of the step's title, to name the field when it's a single one. */
  titleId: string
}

/** The types that can be chosen on creation. A new one = an entry here + `wizard.type.<type>` and `<type>Help`. */
const TYPES: HabitType[] = ['yes_no', 'quantitative', 'avoid']

/**
 * The method's steps, in order. To add one (type, intention, environment, reward…):
 * an entry here with the fields it fills in, and its copy under `wizard.<key>.*` (title, help).
 * "Not now" resets its `fields` to what they were when the wizard opened and moves on to the next.
 */
const STEPS: {
  key: string
  fields: (keyof Draft)[]
  optional: boolean
  visible?: (p: StepProps) => boolean
  Field: (p: StepProps) => ReactNode
}[] = [
  { key: 'name', fields: ['name'], optional: false, Field: NameStep },
  {
    key: 'identity',
    fields: ['identityId'],
    optional: true,
    visible: ({ identities }) => identities.length > 1,
    Field: IdentityStep,
  },
  {
    key: 'type',
    fields: ['type', 'quantitative'],
    optional: true,
    // When editing, the type doesn't change: the step only shows up to adjust a quantitative habit's target.
    visible: ({ editing, draft }) => !editing || draft.type === 'quantitative',
    Field: TypeStep,
  },
  { key: 'frequency', fields: ['frequency'], optional: true, visible: notAvoid, Field: FrequencyStep },
  // For a quantitative habit, the minimum version is its minimum target.
  {
    key: 'versions',
    fields: ['minimumVersion', 'fullVersion'],
    optional: true,
    visible: ({ draft }) => draft.type === 'yes_no',
    Field: VersionsStep,
  },
  // The laws to build; when avoiding, their inverses (no intention: there's nothing to remind).
  { key: 'intention', fields: ['intention'], optional: true, visible: notAvoid, Field: IntentionStep },
  { key: 'environment', fields: ['environment'], optional: true, visible: notAvoid, Field: EnvironmentStep },
  { key: 'reward', fields: ['pairedReward'], optional: true, visible: notAvoid, Field: RewardStep },
  // Inverse laws (habit to avoid): invisible, difficult, and what I'll do instead.
  ...(['cue', 'friction', 'substitute'] as const).map((key) => ({
    key,
    fields: [key],
    optional: true,
    visible: ({ draft }: StepProps) => draft.type === 'avoid',
    Field: (p: StepProps) => <InverseLawStep {...p} field={key} />,
  })),
]

function notAvoid({ draft }: StepProps) {
  return draft.type !== 'avoid'
}

/** Create (`/new`) and edit (`/habit/:id/edit`) are the same wizard. */
export default function HabitWizardScreen() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const [identities, habits] = await Promise.all([db.identities.orderBy('order').toArray(), db.habits.orderBy('order').toArray()])
    return { identities, habits, habit: habits.find((h) => h.id === id) ?? null }
  }, [id])

  if (!data || !settings) return <ScreenSkeleton />
  const { habit, habits, identities } = data
  if (id && !habit) return <NotFound />
  const general = identities.find((i) => i.isGeneral)!
  // Coming from a filtered Today, the filter's identity comes preselected.
  const requested = identities.find((i) => i.id === params.get('identity') && !i.archived)
  const initial: Draft = habit
    ? { ...habit, ...habit.inverseLaws }
    : {
        name: '',
        identityId: (requested ?? general).id,
        type: 'yes_no',
        frequency: { type: 'times_per_period', times: 1, period: 'day' },
      }
  return (
    <Wizard
      key={id ?? 'new'}
      initial={initial}
      habit={habit ?? undefined}
      // Archived identities aren't offered, except the one the habit already has.
      identities={identities.filter((i) => !i.archived || i.id === initial.identityId)}
      habits={habits}
      step={params.get('step') ?? undefined}
      onSave={async ({ cue, friction, substitute, ...rest }) => {
        const fields = { ...rest, inverseLaws: { cue, friction, substitute } }
        if (habit) await db.habits.put(editHabit(habit, fields, new Date(), settings))
        else await db.habits.add(withId<Habit>(newHabit({ ...fields, order: nextOrder(await db.habits.toArray()) }, new Date(), settings)))
      }}
    />
  )
}

/** Two drafts are the same when they only differ in fields left empty ('' or blank lines count as nothing). */
const comparable = (d: Draft) => JSON.stringify(d, (_, v) => (v === '' || (Array.isArray(v) && v.every((x) => x === '')) ? undefined : v))

/**
 * Onboarding uses it too, with fewer steps and its own ending. Creating, it's a wizard that teaches one step at a time;
 * editing (`habit`), the same `STEPS` are sections of a single page with one "Save" (W-01): nothing to walk through.
 */
export function Wizard({
  initial,
  habit,
  identities,
  habits,
  step: requestedStep,
  onSave,
  steps: stepKeys,
  title,
  onBack,
  onFinish,
}: {
  initial: Draft
  habit?: Habit
  identities: Identity[]
  habits: Habit[]
  /** `?step=<key>`: opens that step directly (the diagnosis and the review use it). Editing, its section comes unfolded and focused. */
  step?: string
  onSave: (draft: Draft) => Promise<void>
  /** Only these `STEPS` (all by default). */
  steps?: string[]
  title?: string
  /** "Back" from the first step; by default, the route's "back" (Today). */
  onBack?: () => void
  /** After saving; by default, back to Today (creating) or to where the edit was opened from. */
  onFinish?: () => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial)
  const update = (changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes }))
  const editing = !!habit
  const anchors = possibleAnchors(habit?.id, habits)
  const props = { draft, update, identities, habits, anchors, editing, titleId: 'step-title' }
  const steps = STEPS.filter((s) => (!stepKeys || stepKeys.includes(s.key)) && (!s.visible || s.visible(props)))
  const [n, setStep] = useState(() => Math.max(0, steps.findIndex((s) => s.key === requestedStep)))
  const { form: validation, message, clear } = useFormError()
  // A sentence about the previous step's field never stays on the next one.
  const setN = (i: number) => (clear(), setStep(i))
  const step = steps[n]
  const direction = useDirection(n)
  const isLast = n === steps.length - 1
  const backToOrigin = useBackToOrigin(habit ? `/habit/${habit.id}` : '/')
  const back = editing ? backToOrigin : n > 0 ? () => setN(n - 1) : onBack
  // Editing, the title is the habit: a section opened from a link (`?step=`) still says which habit it changes.
  const heading = title ?? (habit ? habit.name : t('new.title'))

  // When the step changes, focus goes to its title (on open, the name field takes it).
  const titleRef = useRef<HTMLHeadingElement>(null)
  const previous = useRef(n)
  useEffect(() => {
    if (previous.current !== n) titleRef.current?.focus()
    previous.current = n
  }, [n])
  // Editing from a link (the review, the diagnosis): its section's summary takes focus, after the header's own.
  useEffect(() => {
    if (editing && requestedStep) document.querySelector<HTMLElement>(`#section-${requestedStep} > summary`)?.focus()
  }, [editing, requestedStep])

  const form = useRef<HTMLFormElement>(null)
  // Saved once: a double tap or a held Enter would create the habit twice. Only a failed save lets it try again.
  // Also set right before leaving on purpose (archive, delete), so the guard below lets it go.
  const saved = useRef(false)
  // W-05: leaving with unsaved changes asks first, whatever the way out (back, the settings gear, the browser's back).
  const dirty = comparable(draft) !== comparable(initial)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saved.current && currentLocation.pathname !== nextLocation.pathname)
  // Out of the app's reach (a reload, closing the tab, "back" past the app), the browser asks instead.
  useEffect(() => {
    if (!dirty) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [dirty])

  const finish = async () => {
    if (saved.current) return
    if (!draft.name.trim()) {
      if (!editing) return setN(0)
      document.getElementById('section-name')?.setAttribute('open', '')
      return focusById('name')
    }
    // A folded field can't take focus: its section unfolds first so the sentence can point at it.
    form.current?.querySelector(':invalid')?.closest('details')?.setAttribute('open', '')
    // "Save" from a half-done step: let the browser flag the missing field.
    if (!form.current?.reportValidity()) return
    saved.current = true
    try {
      await onSave(draft)
    } catch (e) {
      saved.current = false
      throw e
    }
    if (onFinish) onFinish()
    else if (editing) backToOrigin()
    else navigate('/')
  }
  const next = (e?: FormEvent) => {
    e?.preventDefault()
    if (isLast) void finish()
    else setN(n + 1)
  }
  const notNow = () => {
    update(Object.fromEntries(step.fields.map((f) => [f, initial[f]])))
    next()
  }
  const guard = <AnimatePresence>{blocker.state === 'blocked' && <LeaveGuard blocker={blocker} />}</AnimatePresence>

  if (editing)
    return (
      <div className="space-y-8">
        <ScreenHeader title={heading} onBack={back} />
        <form
          ref={form}
          onSubmit={(e) => {
            e.preventDefault()
            void finish()
          }}
          {...validation}
          className="space-y-8"
        >
          <p className="text-sm font-semibold text-primary">{t('wizard.edit')}</p>
          <div className="space-y-3">
            {steps.map((s) => (
              <details key={s.key} id={`section-${s.key}`} open={s.key === requestedStep} className={cardVariants({ padding: 'none', className: 'group' })}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-2 outline-none focus-visible:focus-ring-inset [&::-webkit-details-marker]:hidden">
                  <h2 id={`${s.key}-title`} className="flex-1 text-lg font-bold">
                    {t(`wizard.${s.key}.title`)}
                  </h2>
                  <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-4 border-t p-4">
                  <PepitaSays step={s.key} />
                  <s.Field {...props} titleId={`${s.key}-title`} />
                </div>
              </details>
            ))}
          </div>
          {message}
          <Button type="submit" className="w-full">
            {t('wizard.save')}
          </Button>
        </form>

        {/* Archive and delete stay folded: editing never shows a destructive action. */}
        <details className={cardVariants({ padding: 'none', className: 'group' })}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-2 font-semibold outline-none focus-visible:focus-ring-inset [&::-webkit-details-marker]:hidden">
            <span className="flex-1">{t('habit.more')}</span>
            <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-4 border-t p-4">
            <p className="text-muted-foreground">{t('habit.archiveHelp')}</p>
            <Button
              variant="secondary"
              className="w-full"
              onClick={async () => {
                await db.habits.update(habit.id, { archived: !habit.archived })
                saved.current = true
                navigate(habit.archived ? '/' : '/archived', { replace: true })
              }}
            >
              {habit.archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
              {t(habit.archived ? 'habit.restore' : 'habit.archive')}
            </Button>
            <DeleteHabit habit={habit} onDelete={() => ((saved.current = true), navigate('/'))} />
          </div>
        </details>
        {guard}
      </div>
    )

  return (
    <div className="space-y-8">
      <ScreenHeader title={heading} onBack={back} />
      {/* `relative`: the leaving step is lifted out of the flow onto it, so both steps move at once. */}
      <form ref={form} onSubmit={next} {...validation} className="relative space-y-8">
        <StepProgress n={n + 1} total={steps.length} />

        {/*
          Steps move like screens: "Next" and "Not now" go forward, "Back" goes back. Only the arriving step's title has the
          id (the fields are labelled by it) and the ref (it takes the focus); the leaving one is inert.
        */}
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <Step key={step.key} direction={direction}>
            <section className="space-y-4">
              <StepTitle ref={titleRef}>{t(`wizard.${step.key}.title`)}</StepTitle>
              <PepitaSays step={step.key} />
              <step.Field {...props} />
              {message}
            </section>
          </Step>
        </AnimatePresence>

        {/* One filled button per step (W-02): skipping is a quiet text action. */}
        <div className="flex flex-col gap-3">
          <Button type="submit">{t(isLast ? 'new.create' : 'wizard.next')}</Button>
          {step.optional && (
            <Button type="button" variant="ghost" onClick={notNow}>
              {t('wizard.notNow')}
            </Button>
          )}
        </div>
      </form>
      {guard}
    </div>
  )
}

function PepitaSays({ step }: { step: string }) {
  const { t } = useTranslation()
  return (
    <p className="flex gap-2 rounded-lg bg-accent p-3 text-accent-foreground">
      <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <span>
        <span className="sr-only">{t('wizard.pepita')} </span>
        {t(`wizard.${step}.help`)}
      </span>
    </p>
  )
}

/** A wizard step's title, focusable. Only the present step carries the `step-title` id: a leaving one gives it up. */
function StepTitle({ ref, children }: { ref: Ref<HTMLHeadingElement>; children: ReactNode }) {
  const isPresent = useIsPresent()
  return (
    <SectionHeading id={isPresent ? 'step-title' : undefined} ref={ref} tabIndex={-1} className="outline-none">
      {children}
    </SectionHeading>
  )
}

/** Asks before a way out throws away the draft. Focus starts on staying; Escape stays too. */
function LeaveGuard({ blocker }: { blocker: Blocker }) {
  const { t } = useTranslation()
  return (
    <ConfirmDialog title={t('wizard.leave.title')} text={t('wizard.leave.text')} onCancel={() => blocker.reset?.()}>
      <Button data-autofocus onClick={() => blocker.reset?.()}>
        {t('wizard.leave.stay')}
      </Button>
      <Button variant="ghost" onClick={() => blocker.proceed?.()}>
        {t('wizard.leave.discard')}
      </Button>
    </ConfirmDialog>
  )
}

function NameStep({ draft, update, titleId, editing }: StepProps) {
  const { t } = useTranslation()
  return (
    <Input id="name" aria-labelledby={titleId} value={draft.name} onChange={(e) => update({ name: e.target.value })} placeholder={t('new.example')} required autoFocus={!editing} autoComplete="off" />
  )
}

function IdentityStep({ draft, update, identities, titleId }: StepProps) {
  const { t } = useTranslation()
  return (
    <Select aria-labelledby={titleId} value={draft.identityId} onChange={(e) => update({ identityId: e.target.value })}>
      {identities.map((i) => (
        <option key={i.id} value={i.id}>
          {identityName(i, t)}
        </option>
      ))}
    </Select>
  )
}

function TypeStep({ draft, update, editing }: StepProps) {
  const { t } = useTranslation()
  return (
    <>
      {!editing && (
        <fieldset className="space-y-3">
          {/* The step's title already asks the question. */}
          <legend className="sr-only">{t('wizard.type.title')}</legend>
          {TYPES.map((type) => (
            <label
              key={type}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border p-3 has-[:checked]:selected has-[:focus-visible]:focus-ring"
            >
              <input
                type="radio"
                name="type"
                className="mt-0.5 size-5 accent-primary"
                checked={draft.type === type}
                onChange={() =>
                  update({
                    type,
                    quantitative: type === 'quantitative' ? (draft.quantitative ?? { unit: '', target: 0, mode: 'at_least' }) : undefined,
                  })
                }
              />
              <span>
                <span className="block font-bold">{t(`wizard.type.${type}`)}</span>
                <span className="block text-sm text-muted-foreground">{t(`wizard.type.${type}Help`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {draft.type === 'quantitative' && draft.quantitative && <QuantitativeFields value={draft.quantitative} onChange={(quantitative) => update({ quantitative })} />}
    </>
  )
}

function InverseLawStep({ draft, update, titleId, field }: StepProps & { field: keyof InverseLaws }) {
  const { t } = useTranslation()
  return (
    <Input
      aria-labelledby={titleId}
      value={draft[field] ?? ''}
      onChange={(e) => update({ [field]: e.target.value })}
      placeholder={t(`wizard.${field}.example`)}
      autoComplete="off"
    />
  )
}

function FrequencyStep({ draft, update, editing }: StepProps) {
  const { t } = useTranslation()
  return (
    <>
      <FrequencyPicker value={draft.frequency} onChange={(frequency) => update({ frequency })} periodOnly={draft.type === 'quantitative'} />
      {/* The only place the rule changes (D-03): say what happens to the days already closed. */}
      {editing && <p className="text-sm text-muted-foreground">{t('habit.frequencyHelp')}</p>}
    </>
  )
}

function VersionsStep({ draft, update }: StepProps) {
  const { t } = useTranslation()
  return (
    <>
      {(['minimumVersion', 'fullVersion'] as const).map((field) => (
        <div key={field} className="space-y-2">
          <Label htmlFor={field}>{t(`wizard.versions.${field}`)}</Label>
          <Input
            id={field}
            value={draft[field] ?? ''}
            onChange={(e) => update({ [field]: e.target.value })}
            placeholder={t(`wizard.versions.${field}Example`)}
            autoComplete="off"
          />
        </div>
      ))}
    </>
  )
}

type WhenMode = '' | 'time' | 'afterHabitId' | 'afterAction'

function IntentionStep({ draft, update, habits, anchors }: StepProps) {
  const { t } = useTranslation()
  const { when, where } = draft.intention ?? {}
  const mode = (when ? Object.keys(when)[0] : '') as WhenMode
  const value = when ? Object.values(when)[0] : ''
  const setIntention = (changes: Intention) => update({ intention: { when, where, ...changes } })
  const phrase = intentionPhrase(draft, habits)
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="when">{t('wizard.intention.when')}</Label>
        <Select
          id="when"
          value={mode}
          onChange={(e) => {
            const m = e.target.value as WhenMode
            setIntention({ when: m ? ({ [m]: m === 'afterHabitId' ? (anchors[0]?.id ?? '') : '' } as When) : undefined })
          }}
        >
          <option value="">{t('wizard.intention.undecided')}</option>
          <option value="time">{t('wizard.intention.whenTime')}</option>
          {(anchors.length > 0 || mode === 'afterHabitId') && <option value="afterHabitId">{t('wizard.intention.whenHabit')}</option>}
          <option value="afterAction">{t('wizard.intention.whenAction')}</option>
        </Select>
      </div>
      {mode === 'time' && (
        <div className="space-y-2">
          <Label htmlFor="time">{t('wizard.intention.time')}</Label>
          <Input id="time" type="time" value={value} onChange={(e) => setIntention({ when: { time: e.target.value } })} />
        </div>
      )}
      {mode === 'afterHabitId' && (
        <div className="space-y-2">
          <Label htmlFor="anchor">{t('wizard.intention.habit')}</Label>
          {/* An archived or deleted anchor isn't offered: "Choose a habit" stays. */}
          <Select id="anchor" value={anchors.some((h) => h.id === value) ? value : ''} onChange={(e) => setIntention({ when: { afterHabitId: e.target.value } })}>
            <option value="" disabled>
              {t('wizard.intention.choose')}
            </option>
            {anchors.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      {mode === 'afterAction' && (
        <div className="space-y-2">
          <Label htmlFor="action">{t('wizard.intention.action')}</Label>
          <Input
            id="action"
            value={value}
            onChange={(e) => setIntention({ when: { afterAction: e.target.value } })}
            placeholder={t('wizard.intention.actionExample')}
            autoComplete="off"
          />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="where">{t('wizard.intention.where')}</Label>
        <Input id="where" value={where ?? ''} onChange={(e) => setIntention({ where: e.target.value })} placeholder={t('wizard.intention.whereExample')} autoComplete="off" />
      </div>
      {/* Not a live region: it changes with every keystroke. It sits right after the fields, where reading on finds it. */}
      <div className="space-y-1">
        {phrase && (
          <>
            <p className="text-sm text-muted-foreground">{t('wizard.intention.preview')}</p>
            <p className="rounded-lg border p-3 font-semibold break-words first-letter:uppercase">{phraseText(phrase, t)}</p>
          </>
        )}
      </div>
    </>
  )
}

function EnvironmentStep({ draft, update }: StepProps) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <Label htmlFor="environment">{t('wizard.environment.list')}</Label>
      {/* One thing per line: empty lines aren't saved. */}
      <Textarea
        id="environment"
        rows={4}
        value={(draft.environment ?? []).join('\n')}
        onChange={(e) => update({ environment: e.target.value.split('\n') })}
        placeholder={t('wizard.environment.example')}
      />
    </div>
  )
}

function RewardStep({ draft, update, titleId }: StepProps) {
  const { t } = useTranslation()
  return (
    <Input
      aria-labelledby={titleId}
      value={draft.pairedReward ?? ''}
      onChange={(e) => update({ pairedReward: e.target.value })}
      placeholder={t('wizard.reward.example')}
      autoComplete="off"
    />
  )
}

function NotFound() {
  const { t } = useTranslation()
  return (
    <>
      <ScreenHeader title={t('habit.notFound')} />
      <p className="text-muted-foreground">{t('habit.notFoundHelp')}</p>
    </>
  )
}
