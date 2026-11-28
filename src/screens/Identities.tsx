import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Ellipsis, Pencil, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button, buttonVariants } from '@/components/ui/button'
import { cardVariants } from '@/components/ui/card'
import { useFormError } from '@/components/ui/form-error'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Notice } from '@/components/ui/notice'
import { SectionHeading } from '@/components/ui/section-heading'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { withId, db, useSettings } from '@/db'
import { moveIdentity, newIdentity, summarizeIdentities, type Identity, type IdentitySummary } from '@/domain'
import { cn, focusById, identityName } from '@/lib/utils'
import { ScreenHeader } from '@/components/ScreenHeader'

export default function IdentitiesScreen() {
  const { t } = useTranslation()
  const [creating, setCreating] = useState(false)
  const [notice, setNotice] = useState('')
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const [identities, habits, logs] = await Promise.all([db.identities.toArray(), db.habits.toArray(), db.logs.toArray()])
    return { identities, habits, logs }
  })

  if (!data || !settings) return <ScreenSkeleton />
  const summary = summarizeIdentities({ ...data, now: new Date(), settings })
  const active = summary.filter((s) => !s.identity.archived)
  const archived = summary.filter((s) => s.identity.archived)

  const move = async (identity: Identity, step: -1 | 1) => {
    const changes = moveIdentity(data.identities, identity.id, step)
    if (!changes.length) return
    await db.identities.bulkPut(changes)
    const position = active.findIndex((s) => s.identity.id === identity.id) + 1 + step
    setNotice(t('identities.moved', { name: identityName(identity, t), position }))
    // When reordering, React moves the node and focus can get lost: we give it back to the pressed button.
    requestAnimationFrame(() => {
      const [self, other] = [step, -step].map((s) => document.getElementById(`move${s}-${identity.id}`))
      ;(self instanceof HTMLButtonElement && !self.disabled ? self : other)?.focus()
    })
  }

  return (
    <div className="space-y-8">
      <header className="space-y-4">
        <div className="space-y-2">
          <ScreenHeader id="identities-title" title={t('identities.title')} />
          <p className="text-muted-foreground">{t('identities.intro')}</p>
        </div>
        {/* Creating is one tap from the top, however long the list; the field only takes room while it's wanted. */}
        {creating ? (
          <NewIdentity
            identities={data.identities}
            onDone={(name) => {
              setCreating(false)
              if (name) setNotice(t('identities.created', { name }))
              focusById('new-identity-button')
            }}
          />
        ) : (
          <Button id="new-identity-button" variant="secondary" className="w-full" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            {t('identities.new')}
          </Button>
        )}
      </header>
      <Notice hidden>{notice}</Notice>

      <ul aria-label={t('identities.list')} className="space-y-3">
        {active.map((s, i) => (
          <li key={s.identity.id}>
            <IdentityRow summary={s} first={i === 0} last={i === active.length - 1} onMove={move} />
          </li>
        ))}
      </ul>

      {archived.length > 0 && (
        <section aria-labelledby="archived" className="space-y-4">
          <SectionHeading id="archived" tabIndex={-1} className="outline-none">
            {t('identities.archived')}
          </SectionHeading>
          <p className="text-sm text-muted-foreground">{t('identities.archivedHelp')}</p>
          <ul className="space-y-3">
            {archived.map((s) => (
              <li key={s.identity.id} className={cardVariants({ padding: 'inline', className: 'flex items-center gap-3' })}>
                <IdentityName summary={s} />
                <Button variant="ghost" onClick={async () => (await db.identities.update(s.identity.id, { archived: false }), focusById('identities-title'))}>
                  <ArchiveRestore aria-hidden />
                  {t('identities.restore')}
                  <span className="sr-only">{identityName(s.identity, t)}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Always here, archived habits or not: a destination that comes and goes with the data can't be learned. */}
      <Link to="/archived" className={buttonVariants({ variant: 'ghost', className: 'w-full' })}>
        <Archive aria-hidden />
        {t('archived.title')}
      </Link>
    </div>
  )
}

/** The form to add an identity. `onDone` gets the new name, or nothing when cancelled. */
function NewIdentity({ identities, onDone }: { identities: Identity[]; onDone: (name?: string) => void }) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const create = async (e: FormEvent) => {
    e.preventDefault()
    const fresh = newIdentity(name, identities)
    if (!fresh.name) return
    await db.identities.add(withId<Identity>(fresh))
    onDone(fresh.name)
  }
  return (
    <form onSubmit={create} onKeyDown={(e) => e.key === 'Escape' && onDone()} className={cardVariants({ padding: 'inline', className: 'space-y-2' })}>
      <Label htmlFor="new-identity">{t('identities.new')}</Label>
      <Input
        id="new-identity"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('identities.example')}
        aria-describedby="new-identity-help"
        autoFocus
        autoComplete="off"
      />
      <p id="new-identity-help" className="text-sm text-muted-foreground">
        {t('identities.help')}
      </p>
      <div className="flex gap-2">
        {/* Disabled while empty rather than `required`: an empty required field would turn red. */}
        <Button type="submit" disabled={!name.trim()}>
          {t('identities.create')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => onDone()}>
          {t('identities.cancel')}
        </Button>
      </div>
    </form>
  )
}

/** Name and votes as one link to the detail: a 44px target without a separate line for it. */
function IdentityName({ summary: { identity, votes, votesToday }, className }: { summary: IdentitySummary; className?: string }) {
  const { t } = useTranslation()
  return (
    <Link
      to={`/identities/${identity.id}`}
      className={cn('group/name block min-h-11 min-w-0 flex-1 rounded-md outline-none focus-visible:focus-ring', className)}
    >
      <span className="block text-lg font-semibold break-words underline-offset-4 group-hover/name:underline">{identityName(identity, t)}</span>
      <span className="block text-sm text-muted-foreground">
        {t('identities.votes', { count: votes })}
        {' · '}
        {t('identities.votesToday', { count: votesToday })}
      </span>
    </Link>
  )
}

/**
 * Renames an identity in place: in the list and in its detail. `onDone` runs after saving or cancelling, to put focus
 * back. "General" can be left without a name of its own (it goes back to the translated one); the others can't.
 */
export function RenameIdentity({ identity, onDone }: { identity: Identity; onDone: () => void }) {
  const { t } = useTranslation()
  const [text, setText] = useState(identity.name)
  const { form, message } = useFormError()
  const field = `rename-${identity.id}`
  const rename = async (e: FormEvent) => {
    e.preventDefault()
    const clean = text.trim()
    if (!clean && !identity.isGeneral) return
    await db.identities.update(identity.id, { name: clean })
    onDone()
  }
  return (
    <form onSubmit={rename} {...form} onKeyDown={(e) => e.key === 'Escape' && onDone()} className={cardVariants({ padding: 'inline', className: 'space-y-2' })}>
      <Label htmlFor={field}>{t('identities.renameField')}</Label>
      <Input
        id={field}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={identity.isGeneral ? t('identity.general') : t('identities.example')}
        required={!identity.isGeneral}
        autoFocus
        autoComplete="off"
      />
      {message}
      <div className="flex gap-2">
        <Button type="submit">{t('identities.save')}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t('identities.cancel')}
        </Button>
      </div>
    </form>
  )
}

/**
 * One row per identity: its name and votes, and "⋯" with its four actions (move up, move down, rename, archive) in place
 * below, like a habit card's menu. The row stays one line of controls whatever the name's length; the menu stays open
 * while reordering, so moving several places is several taps.
 */
function IdentityRow({
  summary,
  first,
  last,
  onMove,
}: {
  summary: IdentitySummary
  first: boolean
  last: boolean
  onMove: (identity: Identity, step: -1 | 1) => void
}) {
  const { t } = useTranslation()
  const { identity } = summary
  const name = identityName(identity, t)
  const [panel, setPanel] = useState<'menu' | 'rename'>()
  const menuId = `identity-menu-${identity.id}`
  const close = () => (setPanel(undefined), focusById(`options-${identity.id}`))

  if (panel === 'rename') return <RenameIdentity identity={identity} onDone={close} />

  return (
    <div className={cardVariants({ padding: 'inline', className: 'space-y-2' })}>
      <div className="flex items-center gap-2">
        <IdentityName summary={summary} className="pl-1" />
        <Button
          id={`options-${identity.id}`}
          variant="ghost"
          size="icon"
          aria-label={t('today.options', { name })}
          aria-expanded={panel === 'menu'}
          aria-controls={menuId}
          onClick={() => setPanel(panel ? undefined : 'menu')}
        >
          <Ellipsis aria-hidden />
        </Button>
      </div>
      {panel === 'menu' && (
        <div id={menuId} role="group" aria-label={t('today.options', { name })} onKeyDown={(e) => e.key === 'Escape' && close()} className="flex flex-wrap gap-1 border-t pt-2">
          <Button id={`move-1-${identity.id}`} variant="ghost" size="icon" disabled={first} onClick={() => onMove(identity, -1)} aria-label={t('identities.moveUp', { name })}>
            <ArrowUp aria-hidden />
          </Button>
          <Button id={`move1-${identity.id}`} variant="ghost" size="icon" disabled={last} onClick={() => onMove(identity, 1)} aria-label={t('identities.moveDown', { name })}>
            <ArrowDown aria-hidden />
          </Button>
          <Button variant="ghost" autoFocus onClick={() => setPanel('rename')}>
            <Pencil aria-hidden />
            {t('identities.rename')}
          </Button>
          {/* "General" can't be archived: it's where habits without an identity go. */}
          {!identity.isGeneral && (
            <Button variant="ghost" onClick={async () => (await db.identities.update(identity.id, { archived: true }), focusById('archived'))}>
              <Archive aria-hidden />
              {t('identities.archive')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
