import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../services/api'
import { useCart } from '../context/CartContext'
import { planReorder } from '../utils/reorder'

async function loadProducts(items) {
  const ids = [...new Set(items.map(item => item.product_id).filter(Boolean))]
  const products = []
  // The catalogue accepts up to 100 IDs per request.
  for (let start = 0; start < ids.length; start += 100) {
    const batch = ids.slice(start, start + 100)
    const { data } = await api.get('/products/', { params: { ids: batch.join(','), page_size: 100 } })
    products.push(...(data.results || data))
  }
  return products
}

export default function ReorderButton({ order }) {
  const cart = useCart()
  const basket = useRef(cart.items)
  useEffect(() => { basket.current = cart.items }, [cart.items])
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const reorder = async () => {
    setBusy(true)
    setFeedback(null)
    try {
      const products = await loadProducts(order.items)
      const { additions, details, requested, added } = planReorder(order.items, products, basket.current)
      additions.forEach(({ product, quantity }) => cart.add(product, quantity))
      const amount = requested === 1 ? '1 item' : `${added} of ${requested} items`
      const message = added
        ? `Added ${amount} to your basket at current prices.`
        : 'No items were added to your basket.'
      setFeedback({ message, details })
    } catch (exception) {
      setFeedback({ message: errorMessage(exception), details: [] })
    } finally {
      setBusy(false)
    }
  }

  return <div className={feedback ? 'reorder-result' : undefined}>
    <button type="button" className="button secondary small" disabled={busy} onClick={reorder}>
      {busy ? 'Checking stock…' : 'Buy again'}
    </button>
    {feedback && <div role="status" className="reorder-feedback">
      <p>{feedback.message}</p>
      {feedback.details.length > 0 && <ul>
        {feedback.details.map((detail, index) => <li key={index}>{detail}</li>)}
      </ul>}
      <Link className="text-link" to="/cart">View basket</Link>
    </div>}
  </div>
}
