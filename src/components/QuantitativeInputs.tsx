import { Plus } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useFormError } from '@/components/ui/form-error'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Quantitative } from '@/domain'

const option =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 has-[:checked]:selected has-[:checked]:font-bold has-[:focus-visible]:focus-ring'

/** Empty or non-numeric = `undefined`: the field is unwritten. */
const parseNumber = (text: string) => (text.trim() === '' || Number.isNaN(Number(text)) ? undefined : Number(text))

/** Mode, target, unit and (with "at least") minimum target. Used by the wizard's "type" step. */
export function QuantitativeFields({ value, onChange }: { value: Quantitative; onChange: (q: Quantitative) => void }) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">{t('quantitative.mode')}</legend>
        {(['at_least', 'at_most'] as const).map((mode) => (
          <label key={mode} className={option}>
            <input type="radio" name={`${id}-mode`} className="size-5 accent-primary" checked={value.mode === mode} onChange={() => onChange({ ...value, mode })} />
            {t(`quantitative.modes.${mode}`)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <div className="w-28 space-y-2">
          <Label htmlFor={`${id}-target`}>{t('quantitative.target')}</Label>
          <Input
            id={`${id}-target`}
            type="number"
            inputMode="decimal"
            min={0.01}
            step="any"
            required
            value={value.target || ''}
            onChange={(e) => onChange({ ...value, target: parseNumber(e.target.value) ?? 0 })}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor={`${id}-unit`}>{t('quantitative.unit')}</Label>
          <Input
            id={`${id}-unit`}
            required
            autoComplete="off"
            placeholder={t('quantitative.unitExample')}
            value={value.unit}
            onChange={(e) => onChange({ ...value, unit: e.target.value })}
          />
        </div>
      </div>
      {value.mode === 'at_least' && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-minimum`}>{t('quantitative.minTarget')}</Label>
          <p id={`${id}-minimum-help`} className="text-sm text-muted-foreground">
            {t('quantitative.minTargetHelp')}
          </p>
          <Input
            id={`${id}-minimum`}
            aria-describedby={`${id}-minimum-help`}
            type="number"
            inputMode="decimal"
            min={0.01}
            max={value.target || undefined}
            step="any"
            className="w-28"
            value={value.minTarget ?? ''}
            onChange={(e) => onChange({ ...value, minTarget: parseNumber(e.target.value) })}
          />
        </div>
      )}
    </div>
  )
}

/** Field to add an amount: on Today's card and when editing a calendar day. */
export function AddValueForm({
  unit,
  name,
  mode,
  target,
  progress,
  onAdd,
  compact = false,
}: {
  /** One row (Today's card): the label for the screen reader only, the unit as the placeholder. */
  compact?: boolean
  unit: string
  name: string
  onAdd: (value: number) => Promise<unknown>
  mode?: 'at_least' | 'at_most'
  target?: number
  progress?: number
}) {
  const { t } = useTranslation()
  const id = useId()
  const [text, setText] = useState('')
  const { form, message } = useFormError()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = parseNumber(text)
    if (!value || value <= 0) return
    await onAdd(value)
    setText('')
  }
  // Two common steps: +1 is always useful; the second adapts to the target magnitude.
  const quickValues =
    target && target > 0
      ? Array.from(new Set([1, target >= 5 ? 5 : Math.max(1, Math.round(target / 2))]))
          .sort((a, b) => a - b)
          .slice(0, 2)
      : []
  const add = async (value: number) => {
    await onAdd(value)
    setText('')
  }
  const over = mode === 'at_most' && typeof progress === 'number' && typeof target === 'number' && progress > target
  if (compact)
    return (
      <form onSubmit={submit} {...form} className="space-y-1">
        <div className="flex items-center gap-2">
          {quickValues.map((value) => (
            <Button
              key={value}
              type="button"
              variant="secondary"
              className="px-3 text-sm tabular-nums"
              disabled={over}
              onClick={() => void add(value)}
              aria-label={t('quantitative.addButton', { name }) + ` +${value}`}
            >
              +{value}
            </Button>
          ))}
          <Label htmlFor={id} className="sr-only">
            {t('quantitative.add', { unit })}
          </Label>
          <Input id={id} type="number" inputMode="decimal" min={0.01} step="any" placeholder={unit} value={text} onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1" />
          <Button type="submit" size="icon" disabled={!text || over} aria-label={t('quantitative.addButton', { name })}>
            <Plus aria-hidden />
          </Button>
        </div>
        {message}
      </form>
    )
  return (
    <form onSubmit={submit} {...form} className="space-y-2">
      {quickValues.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {quickValues.map((value) => (
            <Button
              key={value}
              type="button"
              variant="secondary"
              className="h-auto min-h-9 px-2.5 py-1 text-sm"
              disabled={over}
              onClick={() => void add(value)}
              aria-label={t('quantitative.addButton', { name }) + ` +${value}`}
            >
              +{value}
            </Button>
          ))}
        </div>
      )}
      {/* 5rem basis: beside the button at normal sizes, the button drops below once the text is large. */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-[1_1_5rem] space-y-1">
          <Label htmlFor={id}>{t('quantitative.add', { unit })}</Label>
          {/* Not `required`: the field empties after every add, and a required empty field would turn red right after a vote. */}
          <Input id={id} type="number" inputMode="decimal" min={0.01} step="any" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <Button type="submit" disabled={!text || over} aria-label={t('quantitative.addButton', { name })}>
          <Plus aria-hidden />
          {t('quantitative.addShort')}
        </Button>
      </div>
      {message}
    </form>
  )
}
