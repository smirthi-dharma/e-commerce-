import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearRecentSearches, readRecentSearches, rememberSearch } from './recentSearches'

describe('recent searches', () => {
  beforeEach(() => {
    const items = new Map()
    vi.stubGlobal('localStorage', {
      getItem: key => items.get(key) ?? null,
      setItem: (key, value) => items.set(key, value),
      removeItem: key => items.delete(key),
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('clears only recent searches and starts a fresh list on the next search', () => {
    localStorage.setItem('pandiyan_searches', '["Tea","Bread"]')
    localStorage.setItem('sm_cart', 'basket')
    localStorage.setItem('pandiyan_viewed', '[12]')
    expect(clearRecentSearches()).toBe(true)
    expect(localStorage.getItem('pandiyan_searches')).toBeNull()
    expect(localStorage.getItem('sm_cart')).toBe('basket')
    expect(localStorage.getItem('pandiyan_viewed')).toBe('[12]')
    rememberSearch('Coffee', readRecentSearches())
    expect(readRecentSearches()).toEqual(['Coffee'])
  })

  it('keeps the five most recent terms without repeating a search', () => {
    const terms = ['Tea', 'Milk', 'Rice', 'Oil', 'Salt']
    rememberSearch('Milk', terms)
    expect(readRecentSearches()).toEqual(['Milk', 'Tea', 'Rice', 'Oil', 'Salt'])
    rememberSearch('Bread', readRecentSearches())
    expect(readRecentSearches()).toEqual(['Bread', 'Milk', 'Tea', 'Rice', 'Oil'])
  })

  it('ignores invalid and blank stored values', () => {
    localStorage.setItem('pandiyan_searches', 'broken')
    expect(readRecentSearches()).toEqual([])
    localStorage.setItem('pandiyan_searches', '[null," ",3,"Tea"]')
    expect(readRecentSearches()).toEqual(['Tea'])
  })

  it('keeps searches usable and reports a failed clear when storage is blocked', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(readRecentSearches()).toEqual([])
    expect(rememberSearch('Rice', [])).toEqual(['Rice'])
    expect(clearRecentSearches()).toBe(false)
  })
})
