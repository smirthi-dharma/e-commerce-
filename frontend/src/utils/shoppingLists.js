import { lineTotal } from './cart'

export const maxListSize = 100
export const maxQuantity = 99

export function orderLines(items) {
  const quantities = new Map()
  for (const { product_id, quantity } of items) {
    if (!product_id) continue
    quantities.set(product_id, Math.min(maxQuantity, (quantities.get(product_id) || 0) + quantity))
  }
  return Array.from(quantities, ([product_id, quantity]) => ({ product_id, quantity }))
}

// Saved quantities are independent of temporary stock limits.
export function listRows(list) {
  const products = new Map(list.products.map(product => [product.id, product]))
  const unavailable = new Map((list.unavailable || []).map(item => [item.id, item]))
  return list.items.map(({ product_id, quantity }) => {
    const product = products.get(product_id)
    const info = product || unavailable.get(product_id)
    const available = product?.in_stock ? Math.min(quantity, product.stock) : 0
    return {
      id: product_id, quantity, product, available, name: info?.name, category: info?.category,
      cost: available ? lineTotal({ ...product, quantity: available }) : 0,
    }
  })
}

export function chooseProduct(list, product, replaceId) {
  const items = replaceId == null
    ? [...list.items, { product_id: product.id, quantity: 1 }]
    : list.items.map(item => item.product_id === replaceId ? { ...item, product_id: product.id } : item)
  return { ...list, items, products: [...list.products.filter(p => p.id !== product.id), product] }
}

export function basketAdditions(list, basket) {
  const counts = new Map(basket.map(item => [item.id, item.quantity]))
  const additions = []
  let added = 0
  let requested = 0
  for (const { id, quantity, product, available } of listRows(list)) {
    requested += quantity
    if (!available || (!counts.has(id) && counts.size >= maxListSize)) continue
    const current = counts.get(id) || 0
    const amount = Math.min(available, Math.min(product.stock, maxQuantity) - current)
    if (amount <= 0) continue
    counts.set(id, current + amount)
    additions.push({ product, quantity: amount })
    added += amount
  }
  return { additions, added, requested }
}
