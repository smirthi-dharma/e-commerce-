import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import api, { errorMessage } from '../services/api'
import { money } from './StorefrontTools'
import { ProductImage } from './Shared'
import { listText as t } from '../utils/shoppingListText'

export default function ListProductSearch({ replace, items, onSelect, onClose, disabled }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [page, setPage] = useState(1)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const showResults = Boolean(query.trim() || replace)

  useEffect(() => {
    if (!showResults) return
    const controller = new AbortController()
    setLoading(true)
    setError('')
    // Suggest in-category replacements first. Typing searches the whole catalogue.
    const params = { page }
    if (query.trim()) params.search = query.trim()
    else if (replace?.category) params.category = replace.category
    const timer = setTimeout(() => {
      api.get('/products/', { params, signal: controller.signal })
        .then(({ data }) => {
          if (controller.signal.aborted) return
          const products = data.results || data
          setResults(previous => page === 1 ? products : [...previous, ...products])
          setMore(Boolean(data.next))
        })
        .catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)) })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, page === 1 ? 220 : 0)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [query, replace?.category, showResults, page])

  const options = results.filter(p => p.in_stock && !items.some(item => item.product_id === p.id))
  return <section className="sl-lookup">
    <div className="sl-heading">
      <strong>{replace ? t.suggestions(replace.name || t.unlisted(replace.id)) : t.search}</strong>
      {replace && <button type="button" className="sl-icon" aria-label={t.cancel} disabled={disabled} onClick={onClose}><X size={17} /></button>}
    </div>
    <label className="sl-search">
      <Search size={17} />
      <input type="search" aria-label={t.find} placeholder={t.find} disabled={disabled} value={query}
        onChange={event => { setPage(1); setQuery(event.target.value) }} />
    </label>
    {showResults && <div className="sl-results">
      {(!loading || page > 1) && !error && options.map(p => <div className="sl-option" key={p.id}>
          <div className="sl-photo"><ProductImage product={p} /></div>
          <div><strong>{p.name}</strong><small>{[p.pack_size, money(p.price)].filter(Boolean).join(' · ')}</small></div>
          <button type="button" className="button secondary small" disabled={disabled} onClick={() => { onSelect(p); setPage(1); setQuery('') }}>{replace ? t.swap : t.add}</button>
        </div>)}
      {loading ? <p role="status">{t.searching}</p>
        : error ? <p role="alert">{error}</p>
        : more ? <button type="button" className="text-button" disabled={disabled} onClick={() => setPage(page + 1)}>{t.more}</button>
        : !options.length && <p role="status">{t.noMatches}</p>}
    </div>}
  </section>
}
