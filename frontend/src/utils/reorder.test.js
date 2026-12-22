import { describe, expect, it } from 'vitest'
import { planReorder } from './reorder'

const rice = { id: 1, name: 'Rice', stock: 5, in_stock: true, price: 60 }
const orderLine = { product_id: 1, product_name: 'Rice', quantity: 3 }

describe('buy again', () => {
  it('uses current products and prices for the original quantities', () => {
    const result = planReorder([orderLine], [rice], [])
    expect(result).toEqual({
      additions: [{ product: rice, quantity: 3 }],
      requested: 3, added: 3, details: [],
    })
  })

  it('names missing and delisted products even when another item is available', () => {
    const lines = [
      orderLine,
      { product_id: 2, product_name: 'Tea', quantity: 2 },
      { product_id: null, product_name: 'Milk', quantity: 1 },
    ]
    const result = planReorder(lines, [rice], [])
    expect(result.requested).toBe(6)
    expect(result.added).toBe(3)
    expect(result.details).toEqual(['Tea — currently unavailable.', 'Milk — no longer listed.'])
  })

  it('adds only the stock left after accounting for the existing basket', () => {
    const basket = [{ ...rice, quantity: 4 }]
    const result = planReorder([orderLine], [rice], basket)
    expect(result.additions).toEqual([{ product: rice, quantity: 1 }])
    expect(result.details[0]).toContain('Rice — added 1 of 3')
    expect(basket[0].quantity).toBe(4)
  })

  it('does not reduce an existing basket when stock has dropped', () => {
    const result = planReorder([orderLine], [rice], [{ ...rice, quantity: 6 }])
    expect(result.additions).toEqual([])
    expect(result.added).toBe(0)
    expect(result.details[0]).toContain('Rice')
  })

  it('respects the 99-unit limit across repeated lines', () => {
    const result = planReorder([orderLine, orderLine], [{ ...rice, stock: 140 }], [{ ...rice, quantity: 97 }])
    expect(result.added).toBe(2)
    expect(result.additions).toHaveLength(1)
    expect(result.details[0]).toContain('99')
  })

  it('skips products marked unavailable', () => {
    const result = planReorder([orderLine], [{ ...rice, in_stock: false }], [])
    expect(result.added).toBe(0)
    expect(result.additions).toEqual([])
    expect(result.details).toEqual(['Rice — currently unavailable.'])
  })
})
