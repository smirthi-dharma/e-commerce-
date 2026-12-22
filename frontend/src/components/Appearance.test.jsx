import { describe, expect, it } from 'vitest'
import { normalizeAppearance, resolveTheme } from './Appearance'

describe('store appearance', () => {
  it('uses the device setting for new and invalid preferences', () => {
    for (const value of [null, undefined, 'system', 'unexpected']) {
      expect(normalizeAppearance(value)).toBe('system')
    }
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('keeps an explicit choice when the device theme changes', () => {
    for (const mode of ['light', 'dark']) {
      expect(normalizeAppearance(mode)).toBe(mode)
      expect(resolveTheme(mode, false)).toBe(mode)
      expect(resolveTheme(mode, true)).toBe(mode)
    }
  })
})
