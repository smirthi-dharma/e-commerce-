export function planReorder(items, products, basket) {
  const available = new Map(products.map(product => [product.id, product]))
  const quantities = new Map(basket.map(item => [item.id, item.quantity]))
  const additions = []
  const details = []
  let requested = 0
  let added = 0

  for (const item of items) {
    requested += item.quantity
    const product = available.get(item.product_id)
    const name = item.product_name || product?.name
    if (!product?.in_stock || !Number.isInteger(product.stock) || product.stock < 1) {
      details.push(`${name} — ${item.product_id ? 'currently unavailable' : 'no longer listed'}.`)
      continue
    }

    const current = quantities.get(product.id) || 0
    const limit = Math.min(product.stock, 99)
    const quantity = Math.min(item.quantity, Math.max(0, limit - current))
    if (quantity > 0) {
      additions.push({ product, quantity })
      quantities.set(product.id, current + quantity)
      added += quantity
    }
    if (quantity < item.quantity) {
      const reason = product.stock > 99 ? 'Basket limit of 99 reached for this product' : 'No more stock available'
      details.push(`${name} — added ${quantity} of ${item.quantity}. ${reason}.`)
    }
  }

  return { additions, details, requested, added }
}
