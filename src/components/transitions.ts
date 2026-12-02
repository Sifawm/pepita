import type { MotionValue, Variants } from 'motion/react'
import { createContext, useState } from 'react'
import { cssSeconds, navDirection, type NavDirection } from '@/lib/motion'

type Curve = [number, number, number, number]

let tokens: { fast: number; base: number; slow: number; easeOut: Curve; easeInOut: Curve; easeIn: Curve } | undefined

/**
 * The motion tokens of index.css (`--motion-*`), the one place durations and curves are set, in the units `motion`
 * takes: seconds and cubic-bezier points. Read once, on first use (by then the stylesheet is in).
 */
export function motionTokens() {
  if (tokens) return tokens
  const style = getComputedStyle(document.documentElement)
  const seconds = (name: string) => cssSeconds(style.getPropertyValue(`--motion-${name}`))
  const curve = (name: string) => (style.getPropertyValue(`--motion-${name}`).match(/-?[\d.]+/g) ?? []).map(Number) as Curve
  return (tokens = { fast: seconds('fast'), base: seconds('base'), slow: seconds('slow'), easeOut: curve('ease-out'), easeInOut: curve('ease-in-out'), easeIn: curve('ease-in') })
}

/** How far a screen or step travels: a hint of direction, not a full-width slide. */
const SLIDE_OFFSET = 28

/**
 * Whether to leave transforms out. `MotionConfig` would jump them instead of animating them, and something leaving while
 * still half visible would visibly shift: with reduced motion only the opacity moves.
 */
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The offset toward one side (-1 left, 1 right). None with reduced motion. */
const offset = (side: -1 | 1) => (reduced() ? 0 : side * SLIDE_OFFSET)

/** Exits take a step down from the entrance. */
const exitTransition = () => ({ duration: motionTokens().fast, ease: motionTokens().easeOut })

/**
 * Directional enter/exit, driven by the presence `custom` value (a `NavDirection`): a push arrives from the right and
 * sends the old one left; a pop arrives from the left and sends the old one right. The entrance takes the default
 * transition (base); the exit is a step shorter. With reduced motion only the opacity changes.
 * Use with `initial="enter" animate="center" exit="exit"`, `custom` on both the element and its `AnimatePresence`.
 */
export const slide: Variants = {
  enter: (direction: NavDirection) => ({ x: offset(direction === 'pop' ? -1 : 1), opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: NavDirection) => ({
    x: offset(direction === 'pop' ? 1 : -1),
    opacity: 0,
    transition: exitTransition(),
  }),
}

/**
 * Whether a move went forward (`push`) or back (`pop`), from a position that changes with it: a flow's step index, or
 * the router's history index (`history.state.idx`). Only a new `change` counts as a move (by default, a new position):
 * the screens pass the location key, since while the wizard's blocker reverts a "back" the index moves but the location
 * doesn't. Set during render, so the move and its direction arrive in the same frame.
 */
export function useDirection(position: number | undefined, change: unknown = position): NavDirection {
  const [last, setLast] = useState({ change, position, direction: 'push' as NavDirection })
  if (Object.is(last.change, change)) return last.direction
  const next = { change, position, direction: navDirection(last.position, position) }
  setLast(next)
  return next.direction
}

/** How a screen changes: by its direction, or `none` when the browser already showed it (`browserAnimated`). */
export type ScreenChange = NavDirection | 'none'

/**
 * A whole screen changing: the arriving one crosses the full width while the leaving one goes off the other side, both
 * at once and in step (same duration and curve, so no gap opens between them). Push comes in from the right, pop from
 * the left. With reduced motion they cross-fade in place; with `none` the new one is just there. Same use as `slide`,
 * with a `ScreenChange` as `custom`.
 */
export const screenSlide: Variants = {
  enter: (change: ScreenChange) =>
    change === 'none' ? { x: 0, opacity: 1 } : reduced() ? { opacity: 0 } : { x: (change === 'pop' ? -1 : 1) * window.innerWidth, opacity: 1 },
  center: () => ({ x: 0, opacity: 1, transition: screenTransition() }),
  exit: (change: ScreenChange) =>
    change === 'none'
      ? { opacity: 0, transition: { duration: 0 } }
      : reduced()
        ? { opacity: 0, transition: exitTransition() }
        : { x: (change === 'pop' ? 1 : -1) * window.innerWidth, opacity: 1, transition: screenTransition() },
}

let animatedByBrowser: string | undefined
// Before the router listens (it does once created): this has to know before the router moves to the entry.
window.addEventListener('popstate', (e: PopStateEvent) => (animatedByBrowser = e.hasUAVisualTransition ? e.state?.key : undefined), { capture: true })

/**
 * Whether the browser already showed the move to this history entry (its `key`) with its own animation: iOS Safari's
 * edge swipe back, Android's predictive back. Then the app's own would play it a second time.
 */
export const browserAnimated = (key: string) => animatedByBrowser === key

/**
 * Where the screen around it is in its change (`Step`'s offset and opacity), for something of the screen that can't
 * move inside it, like a fixed bar (fixed inside something moving loses the viewport): put them on its own `style`.
 */
export const StepMotion = createContext<{ x: MotionValue<number>; opacity: MotionValue<number> } | undefined>(undefined)

/** Across the whole screen: the slow step, decelerating. */
const screenTransition = () => ({ duration: motionTokens().slow, ease: motionTokens().easeOut })

/**
 * Presence props for an item that grows in and folds away (fade + height), so what's below glides instead of jumping.
 * It grows in over the base step and folds away over the fast one. Clipped only while it moves (a focus ring shows once
 * it's in). With reduced motion the height jumps and only the opacity fades. Spread on an `m.*` child of an
 * `AnimatePresence`.
 */
export function collapse() {
  const { fast, base, easeInOut } = motionTokens()
  return {
    initial: { height: 0, opacity: 0, overflow: 'hidden' },
    animate: { height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } },
    exit: { height: 0, opacity: 0, overflow: 'hidden', transition: { duration: fast, ease: easeInOut } },
    transition: { duration: base, ease: easeInOut },
  } as const
}

/** The page's dim around a leaving dialog (`useModal`'s, the same as its backdrop), at a given strength. */
const dim = (alpha: number) => `0 0 0 100vmax rgba(0, 0, 0, ${alpha})`

/**
 * A bottom sheet's enter/exit, one the mirror of the other: it rises from below the screen's edge over the slow step,
 * decelerating, and sinks back the way it came over the base step, accelerating, its dim fading with it. Only its
 * position moves: it's whole all the way. With reduced motion it fades in and out in place.
 * Use with `initial="enter" animate="center" exit="exit"` inside an `AnimatePresence`.
 */
export const sheetRise: Variants = {
  enter: () => (reduced() ? { opacity: 0 } : { y: '100%' }),
  center: () => ({ y: 0, opacity: 1, transition: { duration: motionTokens().slow, ease: motionTokens().easeOut } }),
  exit: () =>
    reduced()
      ? { opacity: 0, transition: exitTransition() }
      : { y: '100%', boxShadow: [dim(0.5), dim(0)], transition: { duration: motionTokens().base, ease: motionTokens().easeIn } },
}

/**
 * Enter/exit for an overlay (dialog, notice): it fades in from `from` (a few px lower, a little smaller) and goes
 * back there to leave, the exit a step shorter. With reduced motion only the opacity changes.
 * Use with `initial="enter" animate="center" exit="exit"` inside an `AnimatePresence`.
 */
export function appear(from: { y?: number; scale?: number }): Variants {
  const hidden = () => (reduced() ? { opacity: 0 } : { opacity: 0, ...from })
  return {
    enter: hidden,
    center: { opacity: 1, y: 0, scale: 1 },
    exit: () => ({ ...hidden(), transition: exitTransition() }),
  }
}
