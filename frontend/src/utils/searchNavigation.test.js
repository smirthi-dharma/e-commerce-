import { describe, expect, it } from 'vitest'
import { suggestionAction } from './searchNavigation'

describe('search suggestion keys', () => {
  it('starts at either end and wraps through the options', () => {
    const down = { key: 'ArrowDown' }
    const up = { key: 'ArrowUp' }
    expect(suggestionAction(down, -1, 3)).toEqual({ type: 'move', index: 0 })
    expect(suggestionAction(up, -1, 3)).toEqual({ type: 'move', index: 2 })
    expect(suggestionAction(down, 2, 3).index).toBe(0)
    expect(suggestionAction(up, 0, 3).index).toBe(2)
    expect(suggestionAction(up, 2, 3).index).toBe(1)
  })

  it('lets the form submit unless a visible option is selected', () => {
    const enter = { key: 'Enter' }
    expect(suggestionAction(enter, -1, 3)).toBeNull()
    expect(suggestionAction(enter, 1, 1)).toBeNull()
    expect(suggestionAction(enter, 0, 1)).toEqual({ type: 'select' })
  })

  it('can open and dismiss an empty list without selecting a product', () => {
    expect(suggestionAction({ key: 'ArrowUp' }, -1, 0)).toEqual({ type: 'move', index: -1 })
    expect(suggestionAction({ key: 'Escape' }, -1, 0)).toEqual({ type: 'close' })
  })

  it('leaves text composition, shortcuts and Tab alone', () => {
    expect(suggestionAction({ key: 'Enter', nativeEvent: { isComposing: true } }, 0, 2)).toBeNull()
    expect(suggestionAction({ key: 'ArrowDown', shiftKey: true }, 0, 2)).toBeNull()
    expect(suggestionAction({ key: 'Tab' }, 0, 2)).toBeNull()
  })
})
