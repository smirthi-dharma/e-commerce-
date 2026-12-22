import { expect, it } from 'vitest'
import { addressTitle, labelChoice } from './addressLabel'

it('matches Home and Office in any case and treats every other name as custom', () => {
  expect(labelChoice('Home')).toBe('Home')
  expect(labelChoice(' office ')).toBe('Office')
  expect(labelChoice('Amma’s house')).toBe('Other')
  expect(labelChoice('')).toBe('')
  expect(labelChoice(undefined)).toBe('')
})

it('shows the name first and falls back to the address', () => {
  expect(addressTitle({ label: 'Office', address_line1: '12B' })).toBe('Office')
  expect(addressTitle({ label: ' ', address_line1: '12B' })).toBe('12B')
})
