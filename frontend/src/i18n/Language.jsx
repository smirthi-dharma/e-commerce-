import { createContext, useContext, useEffect, useState } from 'react'
import { Languages } from 'lucide-react'
import tamil from './ta.json'
import './language.css'

export const languageKey = 'pandiyan_language'

function readLanguage() {
  try { return localStorage.getItem(languageKey) === 'ta' ? 'ta' : 'en' }
  catch { return 'en' }
}

// English source phrases are also the fallback for untranslated messages.
// Substitute named values once so each language can choose its own word order.
export function translate(language, phrase, values) {
  if (typeof phrase !== 'string') return phrase
  const text = language === 'ta' && Object.hasOwn(tamil, phrase) ? tamil[phrase] : phrase
  return values ? text.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match) : text
}

const translators = {
  en: (phrase, values) => translate('en', phrase, values),
  ta: (phrase, values) => translate('ta', phrase, values),
}
const LanguageContext = createContext({ language: 'en', t: translators.en })

export function LanguageProvider({ children, admin = false }) {
  const [preferred, setPreferred] = useState(readLanguage)
  const language = admin ? 'en' : preferred

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const toggle = () => {
    const next = language === 'en' ? 'ta' : 'en'
    setPreferred(next)
    try { localStorage.setItem(languageKey, next) } catch { /* Keep the in-memory choice. */ }
  }

  return <LanguageContext.Provider value={{ language, t: translators[language], toggle }}>
    {children}
  </LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)

export function LanguageSwitch() {
  const { language, toggle } = useLanguage()
  const nextTamil = language === 'en'
  return <button type="button" className="language-switch" onClick={toggle}
    aria-label={nextTamil ? 'Switch to Tamil · தமிழ்' : 'ஆங்கிலத்திற்கு மாறவும் · English'}>
    <Languages size={17} aria-hidden="true" />
    <span lang={nextTamil ? 'ta' : 'en'}>{nextTamil ? 'தமிழ்' : 'English'}</span>
  </button>
}
