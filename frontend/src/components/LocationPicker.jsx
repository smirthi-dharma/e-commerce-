import { useLanguage } from '../i18n/Language'
import { LocateFixed, MapPin } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { findMyAddress } from '../services/address'
import { hasLocation, locationAlreadyAllowed, mapLink } from '../utils/location'

// "Use my current location": adds a map pin and hands back the address found there, to fill in the form.
// With `auto`, it runs by itself once if the customer has already allowed location.
export default function LocationPicker({ value, onChange, auto = false }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [filled, setFilled] = useState(null)
  const started = useRef(false)
  const locate = async (tapped = true) => {
    started.current = true
    setBusy(true); setError('')
    try {
      const { place, address } = await findMyAddress()
      setFilled(Boolean(address)); onChange(place, address, tapped)
    } catch (e) { if (tapped) setError(e.message) } finally { setBusy(false) }
  }
  useEffect(() => {
    if (!auto || started.current) return undefined
    let active = true
    locationAlreadyAllowed().then((allowed) => { if (active && allowed && !started.current) locate(false) })
    return () => { active = false }
  }, [auto])
  const pinned = hasLocation(value)
  const approximate = value?.accuracy > 200
  const title = filled ? t('Address filled in from your location') : t('Location pin added')
  const hint = approximate ? t('This location is approximate, so please check the address.')
    : filled ? t('Check it, then add your house or flat number.')
      : filled === false ? t('We couldn’t find the address here, so please type it below.') : t('Our delivery partner will see this spot on the map.')
  return <div className="location-picker">
    <button type="button" className="button secondary full" disabled={busy} onClick={() => locate()}><LocateFixed size={17} /> {busy ? t('Finding your address…') : pinned ? t('Update to my current location') : t('Use my current location')}</button>
    {pinned && <div className="location-pin" role="status">
      <MapPin size={20} />
      <div><strong>{title}</strong><small>{hint}</small>
        <span><a href={mapLink(value)} target="_blank" rel="noreferrer">{t('Check on map')}</a><button type="button" className="text-button" onClick={() => { setFilled(null); onChange(null, null, true) }}>{t('Remove pin')}</button></span>
        {filled && <small className="map-credit">{t('Address data ©')} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> {t('contributors')}</small>}</div>
    </div>}
    {error && <p className="notice error" role="alert">{t(error)}</p>}
  </div>
}
