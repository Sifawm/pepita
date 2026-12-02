import { animate, m, useIsPresent, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { motionTokens } from '@/components/transitions'
import { shouldCommitSwipe, SWIPE_SYSTEM_EDGE, swipeLock } from '@/lib/motion'

type Back = () => void

/** How dark the page gets behind a screen swiped all the way. */
const DIM = 0.2

/** Where a drag never starts: text fields keep their own drags, and an open dialog isn't the screen. */
const IGNORED = 'input, textarea, select, dialog'

const Swipe = createContext<{ x: MotionValue<number>; register: (back: Back) => () => void } | null>(null)

/**
 * Lends the screen's "back" to the swipe: the header calls it with what its control does (undefined: no back, no
 * swipe), so there's one owner of "back". Returns the swipe's offset, for the header to follow the finger too.
 */
// eslint-disable-next-line react-refresh/only-export-components -- the hook is the gesture's other half
export function useSwipeBack(back: Back | undefined) {
  const swipe = useContext(Swipe)
  const latest = useRef(back)
  useLayoutEffect(() => {
    latest.current = back
  })
  const has = back !== undefined
  useLayoutEffect(() => {
    if (swipe && has) return swipe.register(() => latest.current?.())
  }, [swipe, has])
  return swipe?.x
}

/**
 * Swipe right anywhere on the screen but its left edge (the system's own back) to go back, where its header has a "back". Touch only; it takes over only once a
 * rightward movement clearly dominates, so vertical scrolling never starts it. The screen follows the finger over a
 * slightly dimmed page; let go, it goes back (past the distance, or a flick) or springs back into place. When back
 * leaves the screen it carries on to the right as it goes; when it doesn't (a previous step, unsaved changes held),
 * the screen springs back. With reduced motion it still follows the finger, but settles with a fade.
 */
export function SwipeBack({ children }: { children: ReactNode }) {
  const x = useMotionValue(0)
  const opacity = useMotionValue(1)
  const dim = useTransform(x, (offset) => Math.min(offset / window.innerWidth, 1) * DIM)
  const back = useRef<Back>(undefined)
  const [enabled, setEnabled] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number; from: number; locked: boolean }>(undefined)
  const reduced = useReducedMotion()
  const isPresent = useIsPresent()
  const present = useRef(isPresent)

  const register = useCallback((fn: Back) => {
    back.current = fn
    setEnabled(true)
    return () => {
      if (back.current !== fn) return
      back.current = undefined
      setEnabled(false)
    }
  }, [])
  const swipe = useMemo(() => ({ x, register }), [x, register])

  useEffect(() => {
    present.current = isPresent
    // Leaving while swiped (back went through): carry on the way the finger was going. Reduced: the exit's fade does it.
    if (!isPresent && x.get() > 0 && !reduced) void animate(x, window.innerWidth, { duration: motionTokens().fast, ease: motionTokens().easeOut })
  }, [isPresent, x, reduced])

  const returnToRest = async () => {
    const { fast, slow, easeOut } = motionTokens()
    if (!reduced) return void animate(x, 0, { type: 'spring', bounce: 0, duration: slow })
    await animate(opacity, 0, { duration: fast, ease: easeOut })
    if (!present.current) return
    x.jump(0)
    void animate(opacity, 1, { duration: fast, ease: easeOut })
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!enabled || e.pointerType !== 'touch' || !e.isPrimary || e.clientX < SWIPE_SYSTEM_EDGE || (e.target as Element).closest(IGNORED)) return
    x.stop()
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: x.get(), locked: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const dx = e.clientX - d.x
    if (!d.locked) {
      const lock = swipeLock(dx, e.clientY - d.y)
      if (!lock) return
      if (lock === 'ignore') return void (drag.current = undefined)
      d.locked = true
      // The screen keeps the touch from here on: a card under the finger lets go of its press.
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    x.set(Math.max(0, d.from + dx))
  }
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = undefined
    if (!d.locked) return
    if (e.type === 'pointerup' && shouldCommitSwipe({ offset: x.get(), velocity: x.getVelocity(), width: window.innerWidth })) back.current?.()
    // Back may not leave the screen; when it does, the exit takes over from here.
    void returnToRest()
  }

  return (
    <Swipe.Provider value={swipe}>
      {/* Behind everything in the page (`-z-10`): the text stays bright, the page around it darkens. */}
      {enabled && isPresent && <m.div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-black print:hidden" style={{ opacity: dim }} />}
      <m.div
        style={{ x, opacity, touchAction: enabled ? 'pan-y pinch-zoom' : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        {children}
      </m.div>
    </Swipe.Provider>
  )
}
