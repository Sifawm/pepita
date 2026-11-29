import { describe, expect, it } from 'vitest'
import { withLeaving } from './utils'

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
