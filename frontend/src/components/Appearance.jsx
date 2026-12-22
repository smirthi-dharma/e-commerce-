import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import '../appearance.css'

const preferenceKey = 'pandiyan_appearance'
const modes = { system: Monitor, light: Sun, dark: Moon }
const Appearance = createContext(null)

export function normalizeAppearance(value) {
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function resolveTheme(mode, systemDark) {
  if (mode === 'system') return systemDark ? 'dark' : 'light'
  return mode
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => normalizeAppearance(document.documentElement.dataset.appearance))
  const [media] = useState(() => window.matchMedia('(prefers-color-scheme: dark)'))
  const [systemDark, setSystemDark] = useState(media.matches)
  const theme = resolveTheme(mode, systemDark)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.appearance = mode
    document.documentElement.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#176b45')
  }, [mode, theme])

  useEffect(() => {
    const onChange = event => setSystemDark(event.matches)
    const onStorage = event => {
      if (event.key === preferenceKey || event.key === null) setMode(normalizeAppearance(event.newValue))
    }
    media.addEventListener('change', onChange)
    window.addEventListener('storage', onStorage)
    return () => {
      media.removeEventListener('change', onChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [media])

  const choose = value => {
    setMode(value)
    try { localStorage.setItem(preferenceKey, value) } catch { /* Keep the selection for this visit. */ }
  }

  return <Appearance.Provider value={{ mode, choose }}>{children}</Appearance.Provider>
}

export function ThemePicker() {
  const { mode, choose } = useContext(Appearance)
  const Icon = modes[mode]
  return <label className="theme-picker" title={`Appearance (${mode})`}>
    <Icon size={19} aria-hidden="true" />
    <select aria-label="Appearance" value={mode} onChange={event => choose(event.target.value)}>
      <option value="system">Use device theme</option>
      <option value="light">Light mode</option>
      <option value="dark">Dark mode</option>
    </select>
  </label>
}
