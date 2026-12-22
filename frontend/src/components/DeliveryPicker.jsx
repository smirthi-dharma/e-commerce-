import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, LocateFixed, MapPin, Plus, X } from 'lucide-react'
import api from '../services/api'
import { findMyAddress } from '../services/address'
import { useAuth } from '../context/AuthContext'
import { addressTitle } from '../utils/addressLabel'
import { chooseDelivery, readAddressId, readLocated, readPin } from '../utils/deliveryPlace'
import { joinAddress, locationAlreadyAllowed, streetAndArea } from '../utils/location'
import { AddressLabelIcon } from './AddressLabel'

const nearby = ({ place, address }) => joinAddress([streetAndArea(address, place.accuracy), address.city]) || address.state || 'your location'
const SAVE_LOCATION = '/account/addresses?from=location'

export default function DeliveryPicker({ store, unavailable }) {
  const { user } = useAuth()
  const [addresses, setAddresses] = useState([])
  const [addressSearch, setAddressSearch] = useState('')
  const [choice, setChoice] = useState(() => ({ pin: readPin(), addressId: readAddressId(), located: readLocated() }))
  const [draft, setDraft] = useState(choice.pin)
  const [found, setFound] = useState(null)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')
  const dialog = useRef(null)
  const search = useRef(0) // Goes up when the customer moves on, so a slow location answer is ignored.
  const { pin, located } = choice
  const selectedAddress = addresses.find((address) => String(address.id) === String(choice.addressId))
  const pinCodes = store.delivery_pin_codes
  const supported = Boolean(pinCodes?.includes(pin))
  const noDeliveryInfo = unavailable || !Array.isArray(pinCodes)

  useEffect(() => {
    setAddresses([])
    if (!user) return undefined
    const controller = new AbortController()
    const load = () => api.get('/account/addresses/', { signal: controller.signal }).then(({ data }) => setAddresses(data.results || data)).catch(() => {})
    load()
    window.addEventListener('store:addresses-changed', load)
    return () => { controller.abort(); window.removeEventListener('store:addresses-changed', load) }
  }, [user?.id])

  useEffect(() => {
    const changed = ({ detail }) => setChoice({ pin: detail?.pin || '', addressId: detail?.addressId || '', located: detail?.located || null })
    window.addEventListener('store:delivery-changed', changed)
    return () => window.removeEventListener('store:delivery-changed', changed)
  }, [])

  const stopLocating = () => { search.current += 1; setLocating(false) }
  const close = () => dialog.current.close()

  // Fills in the area and PIN from the device's location. Nothing is shown on failure unless the customer tapped.
  const locate = async (tapped = true) => {
    const attempt = ++search.current
    setLocating(true); setMessage('')
    try {
      const { place, address } = await findMyAddress()
      if (attempt !== search.current) return
      if (!address) { setMessage('We found you, but not the address here. Please enter your PIN code below.'); return }
      const spot = { place, address }
      setFound(spot)
      if (!address.pin_code) { setMessage(`You’re near ${nearby(spot)}. Please enter the PIN code below.`); return }
      setDraft(address.pin_code)
      if (noDeliveryInfo) setMessage('Delivery information is unavailable. Please try again shortly.')
      else if (!pinCodes.includes(address.pin_code)) setMessage(`You’re near ${joinAddress([nearby(spot), address.pin_code])}. We don’t deliver there yet, but you can still browse our store.`)
      else chooseDelivery({ pin: address.pin_code, located: spot })
    } catch (error) {
      if (tapped && attempt === search.current) setMessage(error.message)
    } finally { if (attempt === search.current) setLocating(false) }
  }

  const open = () => {
    setDraft(pin); setMessage(''); setFound(located); setAddressSearch('')
    dialog.current.showModal()
    if (supported) return
    const attempt = search.current
    locationAlreadyAllowed().then((allowed) => { if (allowed && attempt === search.current && dialog.current?.open) locate(false) })
  }

  const pickAddress = (address) => {
    stopLocating()
    if (!pinCodes?.includes(address.pin_code)) { setMessage(`We don’t deliver to ${addressTitle(address)} (${address.pin_code}) yet.`); return }
    chooseDelivery({ pin: address.pin_code, addressId: address.id })
    close()
  }

  const submit = (event) => {
    event.preventDefault()
    stopLocating()
    if (noDeliveryInfo) { setMessage('Delivery information is unavailable. Please try again shortly.'); return }
    if (!pinCodes.includes(draft)) { setMessage('We don’t deliver to this PIN yet. You can still browse our store.'); return }
    // Keep the spot we found unless the customer typed a PIN for somewhere else.
    const sameSpot = found && (!found.address.pin_code || found.address.pin_code === draft)
    chooseDelivery({ pin: draft, located: sameSpot ? { ...found, address: { ...found.address, pin_code: draft } } : null })
    close()
  }

  const matches = addresses.filter((address) => `${address.label} ${address.address_line1} ${address.locality}`.toLowerCase().includes(addressSearch.toLowerCase()))
  const heading = !supported ? 'Choose delivery location'
    : store.accepting_orders === false ? 'Orders currently paused'
      : store.estimated_minutes_min ? `Delivery in ${store.estimated_minutes_min}–${store.estimated_minutes_max} min` : `Delivery in ${store.delivery_timeline || 'your local area'}`
  const area = located && (located.address.area.split(',')[0] || located.address.city)
  const summary = !supported ? 'Use my location or enter PIN' : selectedAddress ? `${addressTitle(selectedAddress)} · ${pin}` : area ? `${area} · ${pin}` : `Deliver to ${pin}`

  return <>
    <button className="delivery-picker" onClick={open}><MapPin size={19} /><span><strong>{heading}</strong><small><span className="delivery-summary">{summary}</span> <ChevronDown size={13} /></small></span></button>
    <dialog ref={dialog} aria-labelledby="delivery-title" className="delivery-dialog" onClose={stopLocating} onClick={(event) => { if (event.target === dialog.current) close() }}>
      <button className="dialog-close" aria-label="Close delivery location" onClick={close}><X size={20} /></button>
      <div className="location-symbol"><MapPin size={28} /></div>
      <h2 id="delivery-title">Where should we deliver?</h2>
      <button type="button" className="button primary full delivery-locate" disabled={locating} onClick={() => locate()}><LocateFixed size={18} /> {locating ? 'Finding your location…' : 'Use my current location'}</button>
      {located && !locating && <div className="location-pin" role="status"><MapPin size={20} /><div>
        <strong>Delivering near {joinAddress([nearby(located), pin])}</strong>
        <small>You’ll add your house number at checkout.</small>
        <span><Link to={SAVE_LOCATION} onClick={close}>{user ? 'Save as Home, Office…' : 'Sign in to save this address'}</Link><button type="button" className="text-button" onClick={close}>Done</button></span>
        <small className="map-credit">Address data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors</small>
      </div></div>}
      {message && <p role="status" className="notice">{message}</p>}
      {user && <section className="delivery-addresses" aria-label="Saved addresses">
        <div className="delivery-addresses-head"><strong>Saved addresses</strong><Link to="/account/addresses" onClick={close}><Plus size={15} /> Add address</Link></div>
        {addresses.length > 3 && <input aria-label="Find a saved address" value={addressSearch} onChange={(event) => setAddressSearch(event.target.value)} placeholder="Home, office, area…" />}
        {matches.map((address) => <button type="button" className="delivery-address" key={address.id} aria-pressed={address === selectedAddress} onClick={() => pickAddress(address)}>
          <AddressLabelIcon label={address.label} /><span><strong>{addressTitle(address)}</strong><small>{joinAddress([address.address_line1, address.address_line2, address.locality, address.city, address.pin_code])}</small></span>{address === selectedAddress && <Check size={18} aria-hidden="true" />}
        </button>)}
        {!matches.length && <p>{addresses.length ? 'No saved address matches that.' : 'Save your home, office or any other address to pick it here.'}</p>}
      </section>}
      <form onSubmit={submit}><label htmlFor="delivery-pin">Or enter your PIN code</label><input id="delivery-pin" required pattern="[1-9][0-9]{5}" inputMode="numeric" maxLength={6} placeholder="Enter 6-digit PIN" value={draft} onChange={(event) => { setDraft(event.target.value.replace(/\D/g, '')); setMessage('') }} /><button className="button secondary full">Check delivery</button></form>
      <small>Serving {pinCodes?.join(' & ') || 'our local neighbourhood'}. Availability is verified again at checkout.</small>
    </dialog>
  </>
}
