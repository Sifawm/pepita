import { ChevronLeft } from 'lucide-react'
import { m, useIsPresent } from 'motion/react'
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, matchPath, useLocation, useNavigate } from 'react-router'
import { useSwipeBack } from '@/components/SwipeBack'
import { browserAnimated } from '@/components/transitions'
import { Button, buttonVariants } from '@/components/ui/button'

/** The header's slot: every screen puts its title (its h1) and "back" there. */
// eslint-disable-next-line react-refresh/only-export-components -- the slot and its only consumer belong together
export const HeaderSlot = createContext<HTMLElement | null>(null)

/** The route's parent: where "back" goes when nothing in the app is behind this screen. With no parent, the screen is a root. */
function useRouteBack(): { to: string; label: string } | undefined {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  if (pathname === '/' || pathname === '/onboarding') return undefined
  const edit = matchPath('/habit/:id/edit', pathname)
  if (edit) return { to: `/habit/${edit.params.id}`, label: t('wizard.back') }
  const destination = matchPath('/identities/:id', pathname) ? ['/identities', t('identities.title')] : ['/', t('today.title')]
  return { to: destination[0], label: t('app.backTo', { destination: destination[1] }) }
}

const backClass = '-ml-3 text-primary'

/** Whether an entry of this app is behind the current one. The router keeps each entry's position in `history.state.idx`, also across a reload. */
const canGoBack = () => (window.history.state?.idx ?? 0) > 0

/**
 * "Back" to where the person really came from (the review, Today, the detail), not to the route's parent. Opened from
 * outside the app (a shared link), there's nothing in-app behind it: it goes to `fallback`.
 */
// eslint-disable-next-line react-refresh/only-export-components -- a hook that belongs with the header's "back"
export function useBackToOrigin(fallback: string) {
  const navigate = useNavigate()
  return () => (canGoBack() ? navigate(-1) : navigate(fallback, { replace: true }))
}

/** "Step n of m" with a thin bar: how far along a multi-step flow is, at a glance. */
export function StepProgress({ n, total }: { n: number; total: number }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{t('wizard.step', { n, total })}</p>
      {/* The sentence already says it: the bar is for the eye. */}
      <div aria-hidden className="h-0.5 overflow-hidden rounded-full bg-border">
        <div className="h-full bg-primary duration-(--motion-slow) ease-out motion-safe:transition-[width]" style={{ width: `${(n / total) * 100}%` }} />
      </div>
    </div>
  )
}

/**
 * Puts the screen's title and its "back" in the header. `onBack` (a screen's own steps) wins over the route's. Without a slot, renders nothing.
 * It's also where a screen arrives: it names the page and, after navigating inside the app, takes the focus the pressed link
 * dropped with it, so a screen reader announces the new screen. `action`: an icon button right after the title (e.g. edit).
 * A leaving screen gives the slot up at once, so there's only ever one h1; the arriving title fades in.
 */
export function ScreenHeader({ title, id, onBack, action }: { title: string; id?: string; onBack?: () => void; action?: ReactNode }) {
  const { t } = useTranslation()
  const slot = useContext(HeaderSlot)
  const routeBack = useRouteBack()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const { key } = useLocation()
  const isPresent = useIsPresent()
  // What "back" does, for the control and the swipe alike: the screen's own steps, else back through the history when
  // the app is behind (identity → habit → back is the identity; the review keeps its week), else the route's parent.
  const goBack = () => void (canGoBack() ? navigate(-1) : routeBack && navigate(routeBack.to))
  const back = onBack ?? (routeBack ? goBack : undefined)
  const swipeX = useSwipeBack(isPresent ? back : undefined)
  useEffect(() => {
    document.title = `${title} · Pepita`
  }, [title])
  useEffect(() => {
    // Not on the first load ("default"): focus starts at the top, where the skip link is. Only focus that fell to the page
    // moves: a screen that places it itself (the wizard's first field, a step's title) or a control still on screen
    // (a filter chip that changed the URL) keeps it. A pressed link still in the leaving screen (inert) counts as dropped.
    const active = document.activeElement
    if (key !== 'default' && (!active || active === document.body || active.closest('[inert]'))) heading.current?.focus()
  }, [key])
  if (!slot || !isPresent) return null
  return createPortal(
    // The first load is already there, title included, and so is a screen the browser already brought in (iOS swipe back).
    // It follows the finger along with its screen during a swipe back.
    <m.div initial={key === 'default' || browserAnimated(key) ? false : { opacity: 0 }} animate={{ opacity: 1 }} style={{ x: swipeX }} className="flex min-w-0 items-center gap-1">
      {onBack ? (
        <Button type="button" variant="ghost" size="icon" aria-label={t('wizard.back')} onClick={onBack} className={backClass}>
          <ChevronLeft aria-hidden className="size-6" />
        </Button>
      ) : (
        routeBack && (
          // Back through the history can be any screen, so it's just "Back". The link names the parent it falls back to.
          <Link
            to={routeBack.to}
            aria-label={canGoBack() ? t('wizard.back') : routeBack.label}
            onClick={(e) => {
              e.preventDefault()
              goBack()
            }}
            className={buttonVariants({ variant: 'ghost', size: 'icon', className: backClass })}
          >
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
        )
      )}
      <h1 id={id} ref={heading} tabIndex={-1} className="min-w-0 text-2xl font-bold break-words hyphens-auto outline-none">
        {title}
      </h1>
      {action}
    </m.div>,
    slot,
  )
}
