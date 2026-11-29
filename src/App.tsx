import { liveQuery } from 'dexie'
import { Settings } from 'lucide-react'
import { AnimatePresence, m, useIsPresent } from 'motion/react'
import { lazy, Suspense, useEffect, useState, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { createHashRouter, Link, RouterProvider, ScrollRestoration, useLocation, useOutlet, useRouteError } from 'react-router'
import { SaveFailure } from '@/components/Failures'
import { Notifications } from '@/components/Reminders'
import { slide } from '@/components/motion'
import { HeaderSlot, ScreenHeader } from '@/components/ScreenHeader'
import { SwipeBack } from '@/components/SwipeBack'
import { buttonVariants } from '@/components/ui/button'
import { ScreenSkeleton } from '@/components/ui/skeleton'
import { db, readSettings, reconcileStoredDiagnoses, useSettings } from '@/db'
import { nextCutoff } from '@/domain'
import { navDirection, type NavDirection } from '@/lib/motion'
import TodayScreen from '@/screens/Today'

// Today ships in the main chunk; every other screen loads on first visit (the service worker precaches them all).
const ArchivedScreen = lazy(() => import('@/screens/Archived'))
const HabitDetailScreen = lazy(() => import('@/screens/HabitDetail'))
const HabitWizardScreen = lazy(() => import('@/screens/HabitWizard'))
const DiagnosisScreen = lazy(() => import('@/screens/Diagnosis'))
const IdentitiesScreen = lazy(() => import('@/screens/Identities'))
const IdentityDetailScreen = lazy(() => import('@/screens/IdentityDetail'))
const OnboardingScreen = lazy(() => import('@/screens/Onboarding'))
const SettingsScreen = lazy(() => import('@/screens/Settings'))
const WeeklyReviewScreen = lazy(() => import('@/screens/WeeklyReview'))

/**
 * Keeps diagnoses up to date while the app is open: after every change to habits,
 * logs or settings (also when fixing the past or importing), when coming back to the app and on each
 * logical day cutoff (periods close then and streak breaks may appear).
 */
function useLiveDiagnoses() {
  useEffect(() => {
    let alive = true
    let cutoff: ReturnType<typeof setTimeout> | undefined
    const check = async () => {
      const now = new Date()
      await reconcileStoredDiagnoses(now)
      const { dayCutoff } = await readSettings()
      clearTimeout(cutoff)
      // One second of margin: right at the cutoff it's already the new day.
      if (alive) cutoff = setTimeout(check, nextCutoff(now, dayCutoff).getTime() - now.getTime() + 1000)
    }
    // A second after the last change, not with it: reconciling reads every log in a write transaction, and a tap's
    // repaint would wait behind it. A burst of taps reconciles once. Diagnoses come from closed periods, so the delay never shows.
    let later: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(later)
      later = setTimeout(() => void check(), 1000)
    }
    // Only there to hear about changes, and `check` reads the values itself: a count watches every write to the logs
    // (add, update, delete) without reading thousands of them. Not `primaryKeys()`: Dexie skips updates for that one.
    const changes = liveQuery(() => Promise.all([db.habits.toArray(), db.logs.count(), db.settings.toArray()])).subscribe(soon)
    const onReturn = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      alive = false
      clearTimeout(cutoff)
      clearTimeout(later)
      changes.unsubscribe()
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [])
}

/** The language saved in Settings wins (also after importing a backup); without it, the browser's. */
function useSavedLanguage() {
  const { i18n } = useTranslation()
  const language = useSettings()?.language
  useEffect(() => {
    if (language && language !== i18n.resolvedLanguage) void i18n.changeLanguage(language)
  }, [language, i18n])
}

/** Any unknown address (an old link, a typo): says so and offers the way home. */
function NotFound() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <ScreenHeader title={t('app.notFound')} />
      <p className="text-muted-foreground">{t('app.notFoundHelp')}</p>
      <Link to="/" className={buttonVariants({ variant: 'secondary', className: 'w-full' })}>
        {t('app.goToday')}
      </Link>
    </div>
  )
}

function Header({ onSlot }: { onSlot: (slot: HTMLElement | null) => void }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  return (
    <header className="flex min-h-14 items-center justify-between gap-2 py-2 print:hidden">
      {/* Each screen fills this with `ScreenHeader`: its title and "back". */}
      <div ref={onSlot} className="flex min-w-0" />
      {pathname !== '/settings' && (
        <Link to="/settings" aria-label={t('settings.title')} className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
          {/* Navigation, like "back": 24px. */}
          <Settings aria-hidden className="size-6" />
        </Link>
      )}
    </header>
  )
}

/** Whether this navigation went deeper or back, from the history index of the entry left and the one arrived at. */
function useNavDirection(): NavDirection {
  const { key } = useLocation()
  // Only on a location change: while the wizard's blocker reverts a "back", the index moves but the location doesn't.
  const [nav, setNav] = useState(() => ({ key, idx: window.history.state?.idx as number | undefined, direction: 'push' as NavDirection }))
  if (nav.key === key) return nav.direction
  const idx: number | undefined = window.history.state?.idx
  const next = { key, idx, direction: navDirection(nav.idx, idx) }
  setNav(next)
  return next.direction
}

/**
 * The router restores the scroll right away, but a screen still loading its data (Today shows its skeleton) can be too
 * short to reach it: follow the page as it grows until it gets there, the person takes over, or a second passes.
 */
function useScrollCatchUp() {
  const { key } = useLocation()
  useEffect(() => {
    const y = router.state.restoreScrollPosition
    if (typeof y !== 'number' || window.scrollY >= y) return
    const growing = new ResizeObserver(() => {
      window.scrollTo(0, y)
      if (window.scrollY >= y) stop()
    })
    const timeout = setTimeout(() => stop(), 1000)
    const stop = () => {
      growing.disconnect()
      clearTimeout(timeout)
      for (const type of ['touchstart', 'wheel', 'keydown']) window.removeEventListener(type, stop)
    }
    growing.observe(document.body)
    for (const type of ['touchstart', 'wheel', 'keydown']) window.addEventListener(type, stop, { passive: true })
    return stop
  }, [key])
}

/**
 * One screen in the transition. While it leaves it's inert: nothing in it can be pressed again, and the link that was
 * pressed no longer holds the focus the new screen's heading should take. Swiping right takes it back.
 */
function Screen({ direction, children, ref }: { direction: NavDirection; children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  const isPresent = useIsPresent()
  return (
    <m.div ref={ref} custom={direction} variants={slide} initial="enter" animate="center" exit="exit" inert={!isPresent}>
      <SwipeBack>{children}</SwipeBack>
    </m.div>
  )
}

/** The frame every screen shares: header slot, skip link and the global notices. */
function Layout() {
  const { t } = useTranslation()
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  // The screen as matched now: a leaving screen keeps the one it was rendered with.
  const outlet = useOutlet()
  const { pathname } = useLocation()
  const direction = useNavDirection()
  useScrollCatchUp()
  return (
    <>
      <ScrollRestoration />
      <Notifications />
      <SaveFailure />
      <a
        href="#main"
        onClick={(e) => {
          // With hash routing, a normal anchor would change the route.
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-md focus:bg-card focus:p-3 print:hidden"
      >
        {t('app.skip')}
      </a>
      <HeaderSlot.Provider value={slot}>
        {/* Installed on iOS (`viewport-fit=cover`), the page starts under the status bar: the top inset keeps the header below it. */}
        <div className="mx-auto max-w-md px-4 pt-[env(safe-area-inset-top)] pb-[calc(2.5rem+env(safe-area-inset-bottom))] print:max-w-none print:p-0">
          <Header onSlot={setSlot} />
          {/* `relative`: the leaving screen is lifted out of the flow onto it, so both screens move at once. */}
          <main id="main" tabIndex={-1} className="relative outline-none">
            {/*
              A screen per pathname (a search-only change stays put), sliding by the direction of the navigation; the first
              load is already there. Each screen has its own Suspense, so one still loading shows its skeleton inside its
              own transition and never holds the leaving one.
            */}
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <Screen key={pathname} direction={direction}>
                <Suspense fallback={<ScreenSkeleton />}>{outlet}</Suspense>
              </Screen>
            </AnimatePresence>
          </main>
        </div>
      </HeaderSlot.Provider>
    </>
  )
}

/** A screen that fails reaches the app's own `ErrorBoundary` (main.tsx), not the router's default page. */
function Rethrow(): never {
  throw useRouteError()
}

// A data router so a screen can hold a navigation (`useBlocker`: the wizard's unsaved changes), browser "back" included.
const router = createHashRouter([
  {
    element: <Layout />,
    errorElement: <Rethrow />,
    children: [
      { path: '/', element: <TodayScreen /> },
      { path: '/new', element: <HabitWizardScreen /> },
      { path: '/habit/:id/edit', element: <HabitWizardScreen /> },
      { path: '/habit/:id/diagnosis', element: <DiagnosisScreen /> },
      { path: '/archived', element: <ArchivedScreen /> },
      { path: '/identities', element: <IdentitiesScreen /> },
      { path: '/identities/:id', element: <IdentityDetailScreen /> },
      { path: '/habit/:id', element: <HabitDetailScreen /> },
      { path: '/settings', element: <SettingsScreen /> },
      { path: '/onboarding', element: <OnboardingScreen /> },
      { path: '/review', element: <WeeklyReviewScreen /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default function App() {
  useLiveDiagnoses()
  useSavedLanguage()
  return <RouterProvider router={router} />
}
