import { describe, expect, it } from 'vitest'
import { cssSeconds, navDirection, shouldCommitSwipe, swipeLock, withLeaving } from './motion'

describe('navigation direction', () => {
  it('a later history entry is a push', () => {
    expect(navDirection(0, 1)).toBe('push')
    expect(navDirection(2, 5)).toBe('push')
  })

  it('an earlier history entry is a pop', () => {
    expect(navDirection(1, 0)).toBe('pop')
    expect(navDirection(5, 2)).toBe('pop')
  })

  it('the same entry (a replace) is a push', () => {
    expect(navDirection(3, 3)).toBe('push')
  })

  it('a missing index is a push', () => {
    expect(navDirection(undefined, 0)).toBe('push')
    expect(navDirection(2, undefined)).toBe('push')
    expect(navDirection(undefined, undefined)).toBe('push')
  })
})

describe('swipe back commit', () => {
  const width = 400

  it('a short, slow drag springs back', () => {
    expect(shouldCommitSwipe({ offset: 100, velocity: 100, width })).toBe(false)
  })

  it('a slow drag past about a third of the width goes back', () => {
    expect(shouldCommitSwipe({ offset: 200, velocity: 0, width })).toBe(true)
  })

  it('a fast flick goes back even under the distance', () => {
    expect(shouldCommitSwipe({ offset: 40, velocity: 800, width })).toBe(true)
  })

  it('no travel, or a leftward one, stays however fast it ends', () => {
    expect(shouldCommitSwipe({ offset: 0, velocity: 0, width })).toBe(false)
    expect(shouldCommitSwipe({ offset: 0, velocity: 800, width })).toBe(false)
    expect(shouldCommitSwipe({ offset: -100, velocity: -800, width })).toBe(false)
  })

  it('flicked back to the left, a long drag stays', () => {
    expect(shouldCommitSwipe({ offset: 300, velocity: -600, width })).toBe(false)
  })

  it('exactly at a threshold is not past it', () => {
    // 35% of 400px is 140px.
    expect(shouldCommitSwipe({ offset: 140, velocity: 0, width })).toBe(false)
    expect(shouldCommitSwipe({ offset: 141, velocity: 0, width })).toBe(true)
    expect(shouldCommitSwipe({ offset: 20, velocity: 500, width })).toBe(false)
    expect(shouldCommitSwipe({ offset: 20, velocity: 501, width })).toBe(true)
    expect(shouldCommitSwipe({ offset: 300, velocity: -500, width })).toBe(true)
    expect(shouldCommitSwipe({ offset: 300, velocity: -501, width })).toBe(false)
  })
})

describe('swipe back direction lock', () => {
  it('waits until the finger has clearly moved', () => {
    expect(swipeLock(4, 0)).toBeUndefined()
    expect(swipeLock(0, -5)).toBeUndefined()
  })

  it('a rightward movement that clearly dominates is a swipe', () => {
    expect(swipeLock(20, 0)).toBe('swipe')
    expect(swipeLock(20, -8)).toBe('swipe')
  })

  it('anything else is left alone: vertical, diagonal or leftward', () => {
    expect(swipeLock(2, 20)).toBe('ignore')
    expect(swipeLock(15, 15)).toBe('ignore')
    expect(swipeLock(-20, 0)).toBe('ignore')
  })
})

const id = (item: { id: string }) => item.id
const a = { id: 'a' }
const b = { id: 'b' }
const c = { id: 'c' }

describe('a list with the item that just left put back', () => {
  it('puts it back where it stood', () => {
    expect(withLeaving([a, c], [a, b, c], id, 'b')).toEqual([a, b, c])
    expect(withLeaving([b, c], [a, b, c], id, 'a')).toEqual([a, b, c])
    expect(withLeaving([a, b], [a, b, c], id, 'c')).toEqual([a, b, c])
  })

  it('puts it back as the only one when the list emptied', () => {
    expect(withLeaving([], [b], id, 'b')).toEqual([b])
  })

  it('keeps the list when the item is still in it', () => {
    const items = [{ id: 'b' }, c]
    expect(withLeaving(items, [a, b, c], id, 'b')).toBe(items)
  })

  it('keeps the list when nothing is leaving or it was never shown', () => {
    const items = [a, c]
    expect(withLeaving(items, [a, c], id, '')).toBe(items)
    expect(withLeaving(items, [a, c], id, 'b')).toBe(items)
  })
})

describe('a CSS time in seconds', () => {
  it('reads milliseconds, as written in the source', () => {
    expect(cssSeconds('220ms')).toBe(0.22)
  })

  it('reads seconds, as the minifier rewrites them', () => {
    expect(cssSeconds('.22s')).toBe(0.22)
    expect(cssSeconds(' 0.1s')).toBe(0.1)
  })
})
