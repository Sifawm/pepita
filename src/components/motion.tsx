import { domMax, LazyMotion, m, MotionConfig, useIsPresent } from 'motion/react'
import type { ReactNode, Ref } from 'react'
import { motionTokens, slide } from '@/components/transitions'
import type { NavDirection } from '@/lib/motion'

/**
 * One screen, or one step of a multi-step flow, sliding by its direction (`slide`). Inside `<AnimatePresence
 * mode="popLayout" initial={false} custom={direction}>` with a `relative` parent and a `key` per screen or step. While
 * it leaves it's inert: nothing in it can be pressed again or focused, and the control that was pressed no longer holds
 * the focus the new heading or step title should take.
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
