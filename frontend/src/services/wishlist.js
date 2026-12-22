import api from './api'

export async function saveToWishlist(productId, signal) {
  // The endpoint returns the same wishlist entry if the customer already saved it.
  const { data } = await api.post('/account/wishlist/', { product_id: productId }, { signal })
  if (data?.product?.id !== productId) throw new Error('We couldn’t confirm that this product was saved.')
  return data
}

export function canAddFromWishlist(product, basket) {
  const quantity = basket.find(item => item.id === product.id)?.quantity || 0
  return product.in_stock && quantity < Math.min(product.stock, 99)
}
