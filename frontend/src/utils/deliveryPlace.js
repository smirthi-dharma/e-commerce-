// Where the customer wants this order delivered: a PIN code, plus either one of their saved
// addresses or the spot found with "Use my current location" (never both).
// The found spot is kept only until the tab closes, so an old location is never reused.
const PIN = 'pandiyan_pin'
const ADDRESS = 'pandiyan_address'
const PLACE = 'pandiyan_place'

const read = (storage, key) => { try { return globalThis[storage].getItem(key) || '' } catch { return '' } }
const write = (storage, key, value) => {
  try { if (value) globalThis[storage].setItem(key, value); else globalThis[storage].removeItem(key) } catch { /* Shopping works without storage. */ }
}

export const readPin = () => read('localStorage', PIN)
export const readAddressId = () => read('localStorage', ADDRESS)

// { place: { latitude, longitude, accuracy }, address: { street, area, city, state, pin_code } } or null.
export function readLocated() {
  try {
    const saved = JSON.parse(read('sessionStorage', PLACE))
    return saved?.place?.latitude && saved.address ? saved : null
  } catch { return null }
}
export const forgetLocated = () => write('sessionStorage', PLACE, '')

// Remembers the choice and tells the header, store settings and checkout about it.
export function chooseDelivery({ pin, addressId = null, located = null }) {
  write('localStorage', PIN, pin)
  write('localStorage', ADDRESS, addressId ? String(addressId) : '')
  write('sessionStorage', PLACE, located ? JSON.stringify(located) : '')
  window.dispatchEvent(new CustomEvent('store:delivery-changed', { detail: { pin, addressId, located } }))
}

export const addressesChanged = () => window.dispatchEvent(new Event('store:addresses-changed'))
