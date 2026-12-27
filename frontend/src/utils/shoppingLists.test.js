import { describe, expect, it, vi } from 'vitest'
import api from '../services/api'
import { listNames, saveList } from '../services/shoppingLists'
import { basketAdditions, chooseProduct, listRows, orderLines } from './shoppingLists'

vi.mock('../services/api', () => ({ default: { get: vi.fn(), patch: vi.fn() } }))

const rice = {
  id: 1, name: 'Rice', price: '100.00', stock: 2, in_stock: true,
  wholesale_min_quantity: 3, wholesale_price: '90.00',
}
const list = {
  id: 7, name: 'Weekly', updated_at: '2026-01-01T00:00:00Z',
  items: [{ product_id: 1, quantity: 5 }, { product_id: 2, quantity: 2 }],
  products: [rice], unavailable: [{ id: 2, name: 'Tea', category: 3 }],
}

describe('shopping list editor', () => {
  it('keeps requested quantities but prices only available units, using the applicable tier', () => {
    expect(listRows(list)).toMatchObject([
      { name: 'Rice', quantity: 5, available: 2, cost: 200 },
      { name: 'Tea', category: 3, quantity: 2, available: 0, cost: 0 },
    ])
    expect(listRows({ ...list, products: [{ ...rice, stock: 4 }] })[0].cost).toBe(360)
  })

  it('replaces an unavailable line in place, leaving the original intact on cancel', () => {
    const next = chooseProduct(list, { ...rice, id: 3, name: 'Millet' }, 2)
    expect(listRows(next)[1]).toMatchObject({ id: 3, quantity: 2, name: 'Millet', cost: 200 })
    expect(list.items[1]).toEqual({ product_id: 2, quantity: 2 })
    expect(chooseProduct(next, { id: 4 }).items[2]).toEqual({ product_id: 4, quantity: 1 })
  })

  it('skips deleted order products, combines duplicates and caps the quantity', () => {
    expect(orderLines([...list.items, { product_id: null, quantity: 2 }, { product_id: 1, quantity: 95 }]))
      .toEqual([{ product_id: 1, quantity: 99 }, { product_id: 2, quantity: 2 }])
  })

  it('accounts for products already in the basket, stock and basket limits', () => {
    expect(basketAdditions(list, [{ id: 1, quantity: 1 }])).toEqual({
      additions: [{ product: rice, quantity: 1 }], added: 1, requested: 7,
    })
    const full = Array.from({ length: 100 }, (_, i) => ({ id: i + 10, quantity: 1 }))
    expect(basketAdditions(list, full).added).toBe(0)
    const plentiful = { ...list, products: [{ ...rice, stock: 200 }] }
    expect(basketAdditions(plentiful, [{ id: 1, quantity: 98 }]).added).toBe(1)
  })

  it('loads list choices beyond the first page', async () => {
    api.get.mockResolvedValueOnce({ data: { results: [{ id: 1 }], next: 'page-2' } })
      .mockResolvedValueOnce({ data: { results: [{ id: 2 }], next: null } })
    expect(await listNames()).toEqual([{ id: 1 }, { id: 2 }])
    expect(api.get).toHaveBeenLastCalledWith('/account/shopping-lists/', expect.objectContaining({
      params: { summary: 1, page: 2 },
    }))
  })

  it('sends the saved revision and desired quantities without product snapshots', async () => {
    api.patch.mockResolvedValueOnce({ data: list })
    await saveList({ ...list, name: ' Weekly ' })
    expect(api.patch).toHaveBeenCalledWith('/account/shopping-lists/7/', {
      name: 'Weekly', items: list.items, expected_updated_at: list.updated_at,
    })
  })
})
