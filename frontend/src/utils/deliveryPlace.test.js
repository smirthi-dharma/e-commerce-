import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { chooseDelivery, forgetLocated, readAddressId, readLocated, readPin } from './deliveryPlace'

const storage = () => {
  const values = new Map()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) }
}
const located = { place: { latitude: '10.010497', longitude: '77.476822', accuracy: 12 }, address: { street: 'Madurai Road', area: 'Bangalamedu', city: 'Theni', state: 'Tamil Nadu', pin_code: '625531' } }
let events

beforeEach(() => {
  events = []
  vi.stubGlobal('localStorage', storage())
  vi.stubGlobal('sessionStorage', storage())
  vi.stubGlobal('window', { dispatchEvent: (event) => events.push(event.detail) })
})
afterEach(() => vi.unstubAllGlobals())

it('remembers a location and tells the rest of the store', () => {
  chooseDelivery({ pin: '625531', located })
  expect(readPin()).toBe('625531')
  expect(readLocated()).toEqual(located)
  expect(events).toEqual([{ pin: '625531', addressId: null, located }])
})

it('keeps either a saved address or a location, never both', () => {
  chooseDelivery({ pin: '625531', located })
  chooseDelivery({ pin: '625534', addressId: 7 })
  expect([readAddressId(), readLocated()]).toEqual(['7', null])
  chooseDelivery({ pin: '625531', located })
  expect([readAddressId(), readLocated()]).toEqual(['', located])
  chooseDelivery({ pin: '625531' })
  expect([readAddressId(), readLocated()]).toEqual(['', null])
})

it('forgets the location on sign out and ignores damaged data', () => {
  chooseDelivery({ pin: '625531', located })
  forgetLocated()
  expect(readLocated()).toBeNull()
  sessionStorage.setItem('pandiyan_place', '{oops')
  expect(readLocated()).toBeNull()
})

it('still works when the browser blocks storage', () => {
  const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => { throw new Error('blocked') } }
  vi.stubGlobal('localStorage', blocked); vi.stubGlobal('sessionStorage', blocked)
  chooseDelivery({ pin: '625531', located })
  expect([readPin(), readLocated()]).toEqual(['', null])
  expect(events).toHaveLength(1)
})
