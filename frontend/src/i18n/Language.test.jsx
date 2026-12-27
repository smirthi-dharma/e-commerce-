import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider, LanguageSwitch, languageKey, translate } from './Language'
import tamil from './ta.json'

describe('store language', () => {
  it('keeps English as the default and falls back to the source message', () => {
    expect(translate('en', 'Home')).toBe('Home')
    expect(translate('ta', 'Home')).toBe('முகப்பு')
    expect(translate('ta', 'New section')).toBe('New section')
    expect(translate('ta', 'constructor')).toBe('constructor')
    expect(translate('xx', 'Home')).toBe('Home')
  })

  it('keeps all named values in the Tamil copy', () => {
    const slots = text => (text.match(/\{\w+\}/g) || []).sort()
    for (const [source, localized] of Object.entries(tamil)) {
      expect(localized.trim(), source).not.toBe('')
      expect(slots(localized), source).toEqual(slots(source))
    }
    const name = 'Rice {count}'
    expect(translate('ta', 'View {name}', { name })).toBe('Rice {count} பார்க்க')
  })

  it('reads only the store preference and works without browser storage', () => {
    const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    const render = admin => renderToStaticMarkup(<LanguageProvider admin={admin}><LanguageSwitch /></LanguageProvider>)
    try {
      const setStorage = getItem => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem } })
      setStorage(key => key === languageKey ? 'ta' : 'en-IN')
      expect(render(false)).toContain('lang="en"')
      expect(render(true)).toContain('lang="ta"')
      setStorage(() => 'invalid')
      expect(render(false)).toContain('lang="ta"')
      setStorage(() => { throw new Error('Storage blocked') })
      expect(render(false)).toContain('lang="ta"')
    } finally {
      if (saved) Object.defineProperty(globalThis, 'localStorage', saved)
      else delete globalThis.localStorage
    }
  })
})
