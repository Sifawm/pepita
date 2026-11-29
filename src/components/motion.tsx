import { domMax, LazyMotion, m, MotionConfig, useIsPresent, type Variants } from 'motion/react'
import { useState, type ReactNode, type Ref } from 'react'
import { navDirection, type NavDirection } from '@/lib/motion'

type Curve = [number, number, number, number]

let tokens: { fast: number; base: number; slow: number; easeOut: Curve; easeInOut: Curve } | undefined

/**
 * The motion tokens of index.css (`--motion-*`), the one place durations and curves are set, in the units `motion`
 * takes: seconds and cubic-bezier points. Read once, on first use (by then the stylesheet is in).
 */
// eslint-disable-next-line react-refresh/only-export-components -- the tokens belong with the config that applies them
export function motionTokens() {
  if (tokens) return tokens
  const style = getComputedStyle(document.documentElement)
  // Durations are written in ms.
  const seconds = (name: string) => parseFloat(style.getPropertyValue(`--motion-${name}`)) / 1000
  const curve = (name: string) => (style.getPropertyValue(`--motion-${name}`).match(/-?[\d.]+/g) ?? []).map(Number) as Curve
  return (tokens = { fast: seconds('fast'), base: seconds('base'), slow: seconds('slow'), easeOut: curve('ease-out'), easeInOut: curve('ease-in-out') })
}

/** How far a screen or step travels: a hint of direction, not a full-width slide. */
const SLIDE_OFFSET = 28

/**
 * The offset toward one side (-1 left, 1 right). None with reduced motion: `MotionConfig` would jump it instead of
 * sliding it, and a leaving screen still half visible would visibly shift.
 */
const offset = (side: -1 | 1) => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : side * SLIDE_OFFSET)

/**
 * Directional enter/exit, driven by the presence `custom` value (a `NavDirection`): a push arrives from the right and
 * sends the old one left; a pop arrives from the left and sends the old one right. The entrance takes the default
 * transition (base); the exit is a step shorter. With reduced motion only the opacity changes.
 * Use with `initial="enter" animate="center" exit="exit"`, `custom` on both the element and its `AnimatePresence`.
 */
// eslint-disable-next-line react-refresh/only-export-components -- shared variants, next to the config they rely on
export const slide: Variants = {
  enter: (direction: NavDirection) => ({ x: offset(direction === 'pop' ? -1 : 1), opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: NavDirection) => ({
    x: offset(direction === 'pop' ? 1 : -1),
    opacity: 0,
    transition: { duration: motionTokens().fast, ease: motionTokens().easeOut },
  }),
}

/** Whether a flow's step went forward (`push`) or back (`pop`), from its position in the flow. */
// eslint-disable-next-line react-refresh/only-export-components -- the hook that feeds `Step`
export function useStepDirection(index: number): NavDirection {
  // Set during render, like the screens' direction: the step and its direction arrive in the same frame.
  const [last, setLast] = useState({ index, direction: 'push' as NavDirection })
  if (last.index === index) return last.direction
  const next = { index, direction: navDirection(last.index, index) }
  setLast(next)
  return next.direction
}

/**
 * One step of a multi-step flow, moving like a screen (`slide`). Inside `<AnimatePresence mode="popLayout"
 * initial={false} custom={direction}>` with a `relative` parent and a `key` per step. While it leaves it's inert:
 * nothing in it can be pressed or focused, and it doesn't hold the focus the new step's title should take.
 */
export function Step({ direction, className, children, ref }: { direction: NavDirection; className?: string; children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  const isPresent = useIsPresent()
  return (
    <m.div ref={ref} custom={direction} variants={slide} initial="enter" animate="center" exit="exit" inert={!isPresent} className={className}>
      {children}
    </m.div>
  )
}

/**
 * Presence props for an item that grows in and folds away (fade + height), so what's below glides instead of jumping.
 * Clipped only while it moves (a focus ring shows once it's in). With reduced motion the height jumps and only the
 * opacity fades. Spread on an `m.*` child of an `AnimatePresence`.
 */
// eslint-disable-next-line react-refresh/only-export-components -- shared presence props, next to the config they rely on
export function collapse() {
  const { base, easeInOut } = motionTokens()
  return {
    initial: { height: 0, opacity: 0, overflow: 'hidden' },
    animate: { height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } },
    exit: { height: 0, opacity: 0, overflow: 'hidden' },
    transition: { duration: base, ease: easeInOut },
  } as const
}

/**
 * The app's motion setup: the lightweight `m.*` components with every feature (`domMax`: drag too), the default
 * transition from the tokens, and reduced motion following the system (transforms jump, opacity still fades).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const { base, easeOut } = motionTokens()
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: base, ease: easeOut }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}
