import { describe, expect, it } from 'vitest'
import { navDirection } from './motion'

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
