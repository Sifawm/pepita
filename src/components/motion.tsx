import { domMax, LazyMotion, m, MotionConfig, useIsPresent, useMotionValue, type Variants } from 'motion/react'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { motionTokens, slide, StepMotion, type ScreenChange } from '@/components/transitions'

/**
 * One screen, or one step of a multi-step flow, sliding by its direction (`slide`, or `screenSlide` for a whole screen).
 * Inside `<AnimatePresence mode="popLayout" initial={false} custom={direction}>` with a `relative` parent and a `key`
 * per screen or step. While it leaves it's inert: nothing in it can be pressed again or focused, and the control that
 * was pressed no longer holds the focus the new heading or step title should take. It also leaves from where it was on
 * screen: the new screen resets or restores the page's scroll, and without making up for it the leaving one would jump.
 */
export function Step({
  direction,
  variants = slide,
  className,
  children,
  ref,
}: {
  direction: ScreenChange
  variants?: Variants
  className?: string
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}) {
  const isPresent = useIsPresent()
  // The scroll as it starts leaving: read in the render that lets it go, before the new screen moves the page.
  const [leftAt, setLeftAt] = useState<number>()
  if (isPresent !== (leftAt === undefined)) setLeftAt(isPresent ? undefined : window.scrollY)
  const x = useMotionValue(0)
  const opacity = useMotionValue(1)
  const step = useMemo(() => ({ x, opacity }), [x, opacity])
  const content = useRef<HTMLDivElement>(null)
  // On the inner box: popLayout pins the outer one and corrects any move it measures on it.
  useLayoutEffect(() => {
    if (content.current) content.current.style.translate = leftAt === undefined ? '' : `0 ${window.scrollY - leftAt}px`
  }, [leftAt])
  return (
    <m.div ref={ref} custom={direction} variants={variants} initial="enter" animate="center" exit="exit" inert={!isPresent} style={step} className={className}>
      <div ref={content}>
        <StepMotion.Provider value={step}>{children}</StepMotion.Provider>
      </div>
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
