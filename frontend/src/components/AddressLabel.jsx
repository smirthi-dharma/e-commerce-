import { useState } from 'react'
import { Briefcase, House, MapPin } from 'lucide-react'
import { ADDRESS_LABELS, LABEL_MAX, labelChoice } from '../utils/addressLabel'

export function AddressLabelIcon({ label, size = 18 }) {
  const name = (label || '').trim().toLowerCase()
  const Icon = name === 'home' ? House : ['office', 'work'].includes(name) ? Briefcase : MapPin
  return <Icon size={size} aria-hidden="true" />
}

// "Save address as": Home, Office, or Other with a name the customer types.
export function AddressLabelField({ value, onChange }) {
  const [typed, setTyped] = useState(null) // What is in the name box, so typing "Home…" doesn't jump to the Home button.
  const choice = value && typed !== null ? 'Other' : labelChoice(value)
  const custom = typed ?? (choice === 'Other' && value !== 'Other' ? value : '')
  return <fieldset className="address-label-field">
    <legend>Save address as</legend>
    <div className="address-label-options">{ADDRESS_LABELS.map((name) => <label key={name} className={choice === name ? 'selected' : ''}>
      <input type="radio" name="address-label" checked={choice === name} onChange={() => { setTyped(null); onChange(name) }} />
      <AddressLabelIcon label={name} size={16} /> {name}
    </label>)}</div>
    {choice === 'Other' && <label className="field"><span>Name this address</span><input maxLength={LABEL_MAX} value={custom} onChange={(event) => { setTyped(event.target.value); onChange(event.target.value.trim() ? event.target.value : 'Other') }} placeholder="e.g. Amma’s house, Shop, Hostel" /></label>}
  </fieldset>
}
