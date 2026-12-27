import { useLanguage, LanguageSwitch } from '../i18n/Language'
import { ArrowRight, Check, Gift, LocateFixed, MapPin, Mic, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import StoreLogo from '../components/StoreLogo'
import { readPin } from '../components/StorefrontTools'
import { useAuth } from '../context/AuthContext'
import { findMyAddress } from '../services/address'
import { joinAddress } from '../utils/location'
import api, { errorMessage } from '../services/api'
import '../onboarding.css'

const STEPS = ['name', 'delivery', 'tour']

export default function Onboarding() {
  const { t } = useLanguage()
  const { user, ready, updateUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from
  const destination = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !/^\/(welcome|login|register)(\/|\?|$)/.test(from) ? from : '/'
  const [step, setStep] = useState(0)
  const [name, setName] = useState(() => user?.full_name || '')
  const [email, setEmail] = useState(() => user?.email || '')
  const [pin, setPin] = useState(readPin)
  const [pinCodes, setPinCodes] = useState(null)
  const [pinMessage, setPinMessage] = useState('')
  const [locationState, setLocationState] = useState('')
  const [locationError, setLocationError] = useState('')
  const [foundArea, setFoundArea] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { window.scrollTo(0, 0) }, [step])

  useEffect(() => {
    api.get('/system-settings/public/').then(({ data }) => setPinCodes(Array.isArray(data.delivery_pin_codes) ? data.delivery_pin_codes : [])).catch(() => setPinCodes([]))
  }, [])

  if (!ready) return <div className="state-card">{t('Loading your account…')}</div>
  if (!user) return <Navigate to="/login" replace />

  const saveProfile = async (extra = {}) => {
    const [first, ...rest] = name.trim().split(/\s+/)
    const { data } = await api.patch('/auth/me/', { first_name: first || '', last_name: rest.join(' '), email: email.trim(), ...extra })
    updateUser(data)
    return data
  }

  const submitName = async (event) => {
    event.preventDefault(); setError(''); setBusy(true)
    try { await saveProfile(); setStep(1) } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  // Fills in the PIN now. The full address is found fresh at checkout, so it is never out of date.
  const enableLocation = async () => {
    setLocationState('busy'); setLocationError(''); setPinMessage('')
    try {
      const { address } = await findMyAddress()
      setFoundArea(address ? joinAddress([address.area, address.city, address.pin_code]) : '')
      if (address?.pin_code) setPin(address.pin_code)
      setLocationState('on')
    } catch (e) { setLocationState(''); setLocationError(e.message) }
  }

  const submitPin = (event) => {
    event.preventDefault(); setPinMessage('')
    if (pinCodes?.length && !pinCodes.includes(pin)) { setPinMessage(t('We don’t deliver to this PIN yet. You can still browse the store.')); return }
    try { localStorage.setItem('pandiyan_pin', pin) } catch { /* Optional storage. */ }
    window.dispatchEvent(new CustomEvent('store:delivery-changed', { detail: { pin } }))
    setStep(2)
  }

  const finish = async () => {
    setError(''); setBusy(true)
    try {
      await saveProfile({ onboarding_completed: true })
      navigate(destination, { replace: true })
    } catch (e) { setError(errorMessage(e)); setStep(0) } finally { setBusy(false) }
  }

  const current = STEPS[step]
  return <section className="onboarding">
    <div className="onboarding-card">
      <header className="onboarding-head">
        <Link to="/" className="onboarding-brand" aria-label={t('Pandiyan Stores home')}><span className="store-emblem"><StoreLogo /></span> Pandiyan Stores</Link>
        <LanguageSwitch />
        <ol className="onboarding-progress" aria-label={t('Step {step} of {total}', { step: step + 1, total: STEPS.length })}>{STEPS.map((key, index) => <li key={key} className={index < step ? 'done' : index === step ? 'current' : ''}>{index < step ? <Check size={12} /> : index + 1}</li>)}</ol>
      </header>

      {current === 'name' && <form onSubmit={submitName} className="form-stack">
        <span className="eyebrow">{t('WELCOME')}</span>
        <h1>{t('Vanakkam! Let’s set up your account')}</h1>
        <p className="onboarding-lead">{t('Tell us your name so our delivery partners know who to ask for.')}</p>
        <label className="field"><span>{t('Your name')}</span><input required autoFocus autoComplete="name" maxLength={150} value={name} onChange={(event) => setName(event.target.value)} placeholder={t('e.g. Lakshmi Pandiyan')} /></label>
        <label className="field"><span>{t('Email (optional, for invoices)')}</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        {error && <div className="notice error">{t(error)}</div>}
        <button className="button primary full" disabled={busy || !name.trim()}>{busy ? t('Saving…') : <>{t('Continue')} <ArrowRight size={16} /></>}</button>
      </form>}

      {current === 'delivery' && <form onSubmit={submitPin} className="form-stack">
        <span className="onboarding-icon"><MapPin size={26} /></span>
        <h1>{t('Where should we deliver?')}</h1>
        <p className="onboarding-lead">{t('Turn on location and we’ll fill in your area for you.')}</p>
        {locationState === 'on'
          ? <div className="location-pin" role="status"><MapPin size={20} /><div><strong>{foundArea || t('Location is on')}</strong><small>{foundArea ? t('At checkout we’ll fill in your address. You only add your house number.') : t('Type your PIN code below to check delivery.')}</small></div></div>
          : <button type="button" className="button secondary full" disabled={locationState === 'busy'} onClick={enableLocation}><LocateFixed size={17} /> {locationState === 'busy' ? t('Turning on location…') : t('Turn on location')}</button>}
        {locationError && <p className="notice error" role="alert">{locationError}</p>}
        <label className="field"><span>{locationState === 'on' ? t('Your PIN code') : t('Or type your PIN code')}</span><input required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} placeholder={t('6-digit PIN')} value={pin} onChange={(event) => { setPin(event.target.value.replace(/\D/g, '')); setPinMessage('') }} /></label>
        {pinCodes?.length > 0 && <p className="otp-hint">{t('We currently deliver to')} {pinCodes.join(', ')}.</p>}
        {pinMessage && <div className="notice" role="status">{t(pinMessage)}</div>}
        <button className="button primary full">{t('Check delivery')} <ArrowRight size={16} /></button>
        <button type="button" className="text-button onboarding-skip" onClick={() => setStep(2)}>{t('Skip for now')}</button>
      </form>}

      {current === 'tour' && <div className="form-stack">
        <h1>{t('Shopping, made easy')}</h1>
        <p className="onboarding-lead">{t('A few things you can do with Pandiyan Stores:')}</p>
        <ul className="onboarding-features">
          <li><span><Mic size={20} /></span><div><strong>{t('Search by voice')}</strong><small>{t('Tap the mic in the search bar and say what you need — in English or Tamil.')}</small></div></li>
          <li><span><Truck size={20} /></span><div><strong>{t('Fast local delivery')}</strong><small>{t('Fresh groceries and essentials delivered from our Theni store.')}</small></div></li>
          <li><span><Gift size={20} /></span><div><strong>{t('Refer & earn')}</strong><small>{t('Invite friends and earn wallet credit on their orders.')}</small></div></li>
        </ul>
        {error && <div className="notice error">{t(error)}</div>}
        <button type="button" className="button primary full" disabled={busy} onClick={finish}>{busy ? t('Getting things ready…') : <>{t('Start shopping')} <ArrowRight size={16} /></>}</button>
      </div>}
    </div>
  </section>
}
