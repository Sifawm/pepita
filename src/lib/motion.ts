/** Pure motion logic: decisions about movement that don't need a DOM, so plain tests cover them. */

/** Where a screen change goes: deeper (`push`, arrives from the right) or back (`pop`, leaves to the right). */
export type NavDirection = 'push' | 'pop'

/**
 * The direction of a navigation from the router's history index (`history.state.idx`) of the entry left and the entry
 * arrived at. Only an earlier entry is a pop; the same one (a replace) or an unknown index counts as going deeper.
 */
export function navDirection(previous: number | undefined, current: number | undefined): NavDirection {
  return previous !== undefined && current !== undefined && current < previous ? 'pop' : 'push'
}

/**
 * A CSS time (`220ms` or `.22s`) in seconds. The source writes milliseconds, but the build's minifier rewrites them in
 * seconds, so both units have to read right.
 */
export function cssSeconds(value: string): number {
  const n = parseFloat(value)
  return value.trim().endsWith('ms') ? n / 1000 : n
}

/** How far a swipe back has to travel, as a share of the screen's width, to go back when released slowly. */
export const SWIPE_COMMIT_DISTANCE = 0.35

/** How fast (px/s, rightward) a swipe back has to be released to go back, however short it was: a flick. */
export const SWIPE_COMMIT_VELOCITY = 500

/**
 * Whether a released swipe back goes back, from how far the screen travelled (px, rightward), how fast it was let go
 * (px/s, rightward) and the screen's width: past the distance, or a flick. A screen that didn't move right stays, and so
 * does one flicked back to the left (a change of mind), however far it went.
 */
export function shouldCommitSwipe({ offset, velocity, width }: { offset: number; velocity: number; width: number }): boolean {
  if (offset <= 0 || velocity < -SWIPE_COMMIT_VELOCITY) return false
  return offset > width * SWIPE_COMMIT_DISTANCE || velocity > SWIPE_COMMIT_VELOCITY
}

/**
 * The strip (px) along the left edge where a swipe back never starts: it's the system's own back (iOS Safari's edge swipe),
 * and if both took the touch, going back would happen twice.
 */
export const SWIPE_SYSTEM_EDGE = 32

/** How far (px) a finger has to move before a swipe back decides whether it's one. */
export const SWIPE_LOCK_DISTANCE = 10

/** How many times the horizontal movement has to outweigh the vertical for a swipe back to take over. */
export const SWIPE_LOCK_RATIO = 1.5

/**
 * Whether a touch that moved by (dx, dy) px is a swipe back: undefined until it has moved enough to tell, then
 * `swipe` when rightward clearly dominates, else `ignore` for the rest of the touch (a scroll stays a scroll).
 */
export function swipeLock(dx: number, dy: number): 'swipe' | 'ignore' | undefined {
  if (Math.hypot(dx, dy) < SWIPE_LOCK_DISTANCE) return undefined
  return dx > Math.abs(dy) * SWIPE_LOCK_RATIO ? 'swipe' : 'ignore'
}

/**
 * `items` with the one that just left them (key `leaving`) put back where it stood in `before`, so it can be shown
 * leaving from its place. The same list when nothing is leaving, it's still there, or it was never shown.
 */
export function withLeaving<T>(items: T[], before: T[], key: (item: T) => string, leaving: string): T[] {
  const i = before.findIndex((item) => key(item) === leaving)
  if (i < 0 || items.some((item) => key(item) === leaving)) return items
  return items.toSpliced(Math.min(i, items.length), 0, before[i])
}
