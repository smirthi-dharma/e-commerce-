import { describe, expect, it, vi } from 'vitest'
import api from './api'
import { canAddFromWishlist, saveToWishlist } from './wishlist'

vi.mock('./api', () => ({ default: { post: vi.fn() } }))

describe('save for later', () => {
  const product = { id: 2, stock: 5, in_stock: true }
  it.each([201, 200])('accepts a confirmed wishlist entry with status %i', async status => {
    const entry = { id: 17, product }
    const signal = new AbortController().signal
    api.post.mockResolvedValueOnce({ status, data: entry })
    await expect(saveToWishlist(product.id, signal)).resolves.toEqual(entry)
    expect(api.post).toHaveBeenLastCalledWith('/account/wishlist/', { product_id: 2 }, { signal })
  })

  it('rejects unconfirmed saves and passes request failures back to the basket', async () => {
    api.post.mockResolvedValueOnce({ data: { product: { id: 3 } } })
    await expect(saveToWishlist(2)).rejects.toThrow(/confirm/)
    api.post.mockRejectedValueOnce(new Error('Offline'))
    await expect(saveToWishlist(2)).rejects.toThrow('Offline')
  })

  it('only allows another unit when the basket has room and the product is available', () => {
    expect(canAddFromWishlist(product, [{ id: 2, quantity: 4 }])).toBe(true)
    expect(canAddFromWishlist(product, [{ id: 2, quantity: 5 }])).toBe(false)
    expect(canAddFromWishlist({ ...product, stock: 120 }, [{ id: 2, quantity: 99 }])).toBe(false)
    expect(canAddFromWishlist({ ...product, in_stock: false }, [])).toBe(false)
  })
})
