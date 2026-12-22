import { recordActivity } from '../services/activity'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Clock3, Mic, MicOff, Search, X } from 'lucide-react'
import api from '../services/api'

export const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0)

const SpeechRecognition = typeof window === 'undefined' ? null : (window.SpeechRecognition || window.webkitSpeechRecognition || null)
const VOICE_LANGUAGES = [{ code: 'en-IN', label: 'English' }, { code: 'ta-IN', label: 'தமிழ்' }]
const VOICE_ERRORS = {
  'not-allowed': 'Allow microphone access in your browser settings to search by voice.',
  'service-not-allowed': 'Voice search is turned off in this browser.',
  'no-speech': 'We didn’t hear anything. Tap the mic and try again.',
  'audio-capture': 'No microphone was found on this device.',
  network: 'Voice search needs an internet connection.',
}

function useVoiceSearch(onFinal) {
  const recognition = useRef(null)
  const finalRef = useRef(onFinal)
  finalRef.current = onFinal
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [error, setError] = useState('')
  const [language, setLanguage] = useState(() => { try { return localStorage.getItem('pandiyan_voice_lang') || 'en-IN' } catch { return 'en-IN' } })
  const stop = () => { recognition.current?.abort(); recognition.current = null; setListening(false) }
  const start = (lang = language) => {
    if (!SpeechRecognition) return
    recognition.current?.abort()
    const engine = new SpeechRecognition()
    engine.lang = lang
    engine.interimResults = true
    engine.maxAlternatives = 1
    engine.continuous = false
    engine.onresult = (event) => {
      const text = Array.from(event.results).map(result => result[0].transcript).join(' ').trim()
      setHeard(text)
      if (event.results[event.results.length - 1].isFinal && text) { stop(); finalRef.current(text) }
    }
    engine.onerror = (event) => { if (event.error !== 'aborted') setError(VOICE_ERRORS[event.error] || 'Voice search didn’t work. Please try again or type your search.') }
    engine.onend = () => { if (recognition.current === engine) { recognition.current = null; setListening(false) } }
    recognition.current = engine
    setHeard(''); setError(''); setListening(true)
    try { engine.start() } catch { setListening(false) }
  }
  const switchLanguage = (lang) => {
    setLanguage(lang)
    try { localStorage.setItem('pandiyan_voice_lang', lang) } catch { /* Optional storage. */ }
    if (listening) start(lang)
  }
  useEffect(() => () => recognition.current?.abort(), [])
  return { supported: Boolean(SpeechRecognition), listening, heard, error, language, start, stop, switchLanguage, clearError: () => setError('') }
}

export function StoreSearch() {
  const navigate = useNavigate()
  const location = useLocation()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [status, setStatus] = useState('')
  const [recent, setRecent] = useState(() => { try { const list = JSON.parse(localStorage.getItem('pandiyan_searches') || '[]'); return Array.isArray(list) ? list.filter(x => typeof x === 'string').slice(0, 5) : [] } catch { return [] } })
  useEffect(() => { setQuery(new URLSearchParams(location.search).get('search') || ''); setOpen(false) }, [location])
  useEffect(() => {
    if (!open || !query.trim()) { setResults([]); setStatus(''); return }
    const controller = new AbortController()
    setStatus('Searching…')
    setResults([])
    const timer = setTimeout(() => api.get('/products/', { params: { search: query.trim(), page_size: 5 }, signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return
      const rows = data.results || data
      setResults(rows); setStatus(rows.length ? '' : 'No matches. Try a product or category name.')
    }).catch(() => { if (!controller.signal.aborted) setStatus('Suggestions unavailable. Press Search to try again.') }), 250)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, open])
  const remember = (term) => { const next = [term, ...recent.filter(x => x !== term)].slice(0, 5); setRecent(next); try { localStorage.setItem('pandiyan_searches', JSON.stringify(next)) } catch { /* Storage is optional. */ } }
  const search = (term) => { const text = term.trim(); if (text) { remember(text); recordActivity('search') }; setOpen(false); navigate(`/products${text ? `?search=${encodeURIComponent(text)}` : ''}`) }
  const voice = useVoiceSearch((text) => { setQuery(text); search(text) })
  return <div className="store-search" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }} onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
    <form className="search-box" role="search" onSubmit={e => { e.preventDefault(); search(query) }}><input aria-label="Search products" aria-controls={open ? 'search-suggestions' : undefined} placeholder="Search for milk, rice, everyday essentials…" value={query} onFocus={() => setOpen(true)} onChange={e => { setQuery(e.target.value); setOpen(true) }} />{query && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button>}{voice.supported && <button type="button" className={`search-tool${voice.listening ? ' listening' : ''}`} aria-label={voice.listening ? 'Stop voice search' : 'Search by voice'} aria-pressed={voice.listening} onClick={() => { setOpen(false); voice.listening ? voice.stop() : voice.start() }}>{voice.listening ? <MicOff size={19} /> : <Mic size={19} />}</button>}<button type="submit" aria-label="Search products"><Search size={21} aria-hidden="true" /></button></form>
    {(voice.listening || voice.error) && <div className="voice-panel" role="status"><span className="voice-dot">{voice.error ? <MicOff size={20} /> : <Mic size={20} />}</span><p>{voice.error || (voice.heard ? `“${voice.heard}”` : 'Listening… say what you need')}{!voice.error && <small>For example “tomato”, “ponni rice” or “பால்”</small>}</p>{voice.error ? <button type="button" className="text-button" onClick={voice.clearError}>OK</button> : <div className="voice-langs" role="group" aria-label="Voice search language">{VOICE_LANGUAGES.map(lang => <button type="button" key={lang.code} aria-pressed={voice.language === lang.code} onClick={() => voice.switchLanguage(lang.code)}>{lang.label}</button>)}</div>}</div>}
    {open && <div className="search-suggestions" id="search-suggestions"><strong>{query.trim() ? 'Matching products' : recent.length ? 'Recent searches' : 'Find your everyday favourites'}</strong>{status && <p role="status">{status}</p>}{query.trim() ? results.map(p => <Link key={p.id} to={`/products/${p.id}`} onClick={() => { remember(query.trim()); setOpen(false) }}><Search size={16} /><span>{p.name}</span><small>{money(p.price)}</small></Link>) : (recent.length ? recent : ['Rice', 'Milk', 'Snacks']).map(term => <button type="button" key={term} onClick={() => search(term)}><Clock3 size={16} />{term}<ArrowRight size={14} /></button>)}</div>}
  </div>
}

export function ProductSkeletons({ count = 6 }) { return <div className="product-grid" role="status" aria-label="Loading products">{Array.from({ length: count }, (_, i) => <div className="skeleton-card" key={i}><div /><span /><span /><span /></div>)}</div> }
