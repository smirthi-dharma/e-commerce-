import { describe, expect, it } from 'vitest'
import { addValue, attributeValues, buildRows, combinations, groupName, optionLabel, pickVariant, skuFor, variantSummaryText } from './productVariants'

describe('product variants', () => {
  it('builds every size and colour combination', () => {
    const combos = combinations([{ name: 'Size', values: ['M', 'L'] }, { name: 'Colour', values: ['Red', 'Blue'] }, { name: '', values: ['ignored'] }])
    expect(combos.map(optionLabel)).toEqual(['M / Red', 'M / Blue', 'L / Red', 'L / Blue'])
    expect(combinations([{ name: 'Flavour', values: [] }])).toEqual([])
  })

  it('ignores blank and repeated values', () => {
    expect(addValue(['Bubbly'], ' bubbly ')).toEqual(['Bubbly'])
    expect(addValue(['Bubbly'], '  ')).toEqual(['Bubbly'])
    expect(addValue(['Bubbly'], 'Fruit & Nut')).toEqual(['Bubbly', 'Fruit & Nut'])
  })

  it('makes SKUs from the prefix and options', () => {
    expect(skuFor('rice', { Weight: '1 kg' })).toBe('RICE-1KG')
    expect(skuFor('', { Size: 'M', Colour: 'Red' })).toBe('SKU-M-RED')
  })

  it('keeps typed prices and edited SKUs when types change', () => {
    const first = buildRows([{ name: 'Size', values: ['M'] }], [], { skuPrefix: 'TEE', price: '399', stock: '5' })
    expect(first[0]).toMatchObject({ sku: 'TEE-M', price: '399', stock: '5', included: true })
    const edited = [{ ...first[0], price: '450', sku: 'MY-SKU', skuEdited: true }]
    const next = buildRows([{ name: 'Size', values: ['M', 'L'] }], edited, { skuPrefix: 'SHIRT', price: '399' })
    expect(next.map((row) => [row.sku, row.price])).toEqual([['MY-SKU', '450'], ['SHIRT-L', '399']])
  })

  it('lists attributes and picks the closest in-stock variant', () => {
    const variants = [
      { id: 1, variant_options: { Size: 'M', Colour: 'Red' } },
      { id: 2, variant_options: { Size: 'L', Colour: 'Red' } },
      { id: 3, variant_options: { Size: 'L', Colour: 'Blue' } },
    ]
    expect(attributeValues(variants)).toEqual([['Size', ['M', 'L']], ['Colour', ['Red', 'Blue']]])
    expect(pickVariant(variants, variants[0], 'Size', 'L').id).toBe(2)
    expect(pickVariant(variants, variants[0], 'Colour', 'Blue').id).toBe(3)
    expect(pickVariant(variants, variants[0], 'Colour', 'Green')).toBeNull()
  })

  it('names a group card after the product, not one variant', () => {
    expect(groupName({ name: 'Cotton T-shirt – M / Red', variant_options: { Size: 'M', Colour: 'Red' } })).toBe('Cotton T-shirt')
    expect(groupName({ name: 'Ponni rice 5 kg', variant_options: {} })).toBe('Ponni rice 5 kg')
    expect(groupName({ name: 'Renamed tee', variant_options: { Size: 'M' } })).toBe('Renamed tee')
  })

  it('summarises how many options a group card stands for', () => {
    expect(variantSummaryText({ count: 4, attributes: ['Flavour'] })).toBe('4 flavours')
    expect(variantSummaryText({ count: 3, attributes: ['Weight'] })).toBe('3 pack sizes')
    expect(variantSummaryText({ count: 2, attributes: ['Fit'] })).toBe('2 options')
    expect(variantSummaryText({ count: 6, attributes: ['Size', 'Colour'] })).toBe('6 options · Size, Colour')
    expect(variantSummaryText({ count: 2, attributes: [] })).toBe('2 pack sizes')
    expect(variantSummaryText(null)).toBe('')
  })
})
