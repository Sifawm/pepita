import { ChevronLeft } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, matchPath, useLocation, useNavigate } from 'react-router'
import { Button, buttonVariants } from '@/components/ui/button'

/** The header's slot: every screen puts its title (its h1) and "back" there. */
// eslint-disable-next-line react-refresh/only-export-components -- the slot and its only consumer belong together
export const HeaderSlot = createContext<HTMLElement | null>(null)

/** Where "back" goes by route, like in any mobile app. With no destination, the screen is a root. */
function useRouteBack(): { to: string; label: string } | undefined {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  if (pathname === '/' || pathname === '/onboarding') return undefined
  const edit = matchPath('/habit/:id/edit', pathname)
  if (edit) return { to: `/habit/${edit.params.id}`, label: t('wizard.back') }
  const destination = matchPath('/identities/:id', pathname) ? ['/identities', t('identities.title')] : ['/', t('today.title')]
  return { to: destination[0], label: t('app.backTo', { destination: destination[1] }) }
}

const backClass = '-ml-3 min-w-11 px-0 text-primary'

/**
 * "Back" to where the person really came from (the review, Today, the detail), not to the route's parent. Opened from
 * outside the app (a reload, a shared link), there's nothing in-app behind it: it goes to `fallback`. The router keeps
 * the entry's position in `history.state.idx`, also across a reload.
 */
// eslint-disable-next-line react-refresh/only-export-components -- a hook that belongs with the header's "back"
export function useBackToOrigin(fallback: string) {
  const navigate = useNavigate()
  return () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(fallback, { replace: true }))
}

/** "Step n of m" with a thin bar: how far along a multi-step flow is, at a glance. */
export function StepProgress({ n, total }: { n: number; total: number }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{t('wizard.step', { n, total })}</p>
      {/* The sentence already says it: the bar is for the eye. */}
      <div aria-hidden className="h-0.5 overflow-hidden rounded-full bg-border">
        <div className="h-full bg-primary motion-safe:transition-[width]" style={{ width: `${(n / total) * 100}%` }} />
      </div>
    </div>
  )
}

/**
 * Puts the screen's title and its "back" in the header. `onBack` (a screen's own steps) wins over the route's. Without a slot, renders nothing.
 * It's also where a screen arrives: it names the page and, after navigating inside the app, takes the focus the pressed link
 * dropped with it, so a screen reader announces the new screen. `action`: an icon button right after the title (e.g. edit).
 */
export function ScreenHeader({ title, id, onBack, action }: { title: string; id?: string; onBack?: () => void; action?: ReactNode }) {
  const { t } = useTranslation()
  const slot = useContext(HeaderSlot)
  const routeBack = useRouteBack()
  const heading = useRef<HTMLHeadingElement>(null)
  const { key } = useLocation()
  useEffect(() => {
    document.title = `${title} · Pepita`
  }, [title])
  useEffect(() => {
    // Not on the first load ("default"): focus starts at the top, where the skip link is. Only focus that fell to the page
    // moves: a screen that places it itself (the wizard's first field, a step's title) or a control still on screen
    // (a filter chip that changed the URL) keeps it.
    if (key !== 'default' && (!document.activeElement || document.activeElement === document.body)) heading.current?.focus()
  }, [key])
  if (!slot) return null
  return createPortal(
    <>
      {onBack ? (
        <Button type="button" variant="ghost" aria-label={t('wizard.back')} onClick={onBack} className={backClass}>
          <ChevronLeft aria-hidden className="size-6" />
        </Button>
      ) : (
        routeBack && (
          <Link to={routeBack.to} aria-label={routeBack.label} className={buttonVariants({ variant: 'ghost', className: backClass })}>
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
        )
      )}
      <h1 id={id} ref={heading} tabIndex={-1} className="min-w-0 text-2xl font-bold break-words hyphens-auto outline-none">
        {title}
      </h1>
      {action}
    </>,
    slot,
  )
}
