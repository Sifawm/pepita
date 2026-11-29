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
