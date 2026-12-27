import { useLanguage } from '../i18n/Language'
import { recordActivity } from '../services/activity'
import { ArrowRight, LayoutGrid, Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { ErrorState, ProductCard } from '../components/Shared'
import api, { errorMessage } from '../services/api'
import { ProductSkeletons } from '../components/StorefrontTools'
import CategoryVisual from '../components/CategoryVisual'

export default function Products() {
  const { t } = useLanguage()
  const { categories = [], categoryError, refreshCategories } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [brands, setBrands] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [totalPages, setTotalPages] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [retry, setRetry] = useState(0)
  const activeCategory = categories.find(c => String(c.id) === params.get('category'))
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    const timer = setTimeout(() => api.get('/products/', { params: Object.fromEntries(params.entries()), signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        const results = data.results || data
        setBrands(data.brands || [])
        if (params.get('search') && !results.length) recordActivity('empty_search')
        setTotalPages(data.total_pages || Math.max(1, Math.ceil((data.count ?? results.length) / (data.page_size || 12)))); setProducts(results); setTotal(data.count ?? results.length); setHasNext(Boolean(data.next))
      })
      .catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) }), params.get('search') ? 250 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [params, retry])
  const setParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  const page = Math.max(1, Number(params.get('page')) || 1)
  return <section className="quick-catalogue wrap">
    <div className="catalogue-breadcrumb"><Link to="/">{t('Home')}</Link><span>/</span><span>{activeCategory?.name || t('All products')}</span></div>
    <div className="catalogue-layout">
      <aside className="catalogue-sidebar"><div className="sidebar-heading">{t('Shop by category')}</div><nav aria-label={t('Shop by category')}><button className={!params.get('category') ? 'selected' : ''} aria-pressed={!params.get('category')} onClick={() => setParam('category', '')}><span className="category-visual category-all"><LayoutGrid size={24} /></span><span>{t('All products')}</span></button>{categories.map(category => <button className={params.get('category') === String(category.id) ? 'selected' : ''} aria-pressed={params.get('category') === String(category.id)} key={category.id} onClick={() => setParam('category', String(category.id))}><CategoryVisual name={category.name} imageUrl={category.image_url} /><span>{category.name}</span></button>)}</nav>{categoryError && <button className="category-retry" onClick={refreshCategories}>{t('Reload categories')}</button>}<div className="sidebar-note"><span>{t('LOCAL STORE.')}<br /><b>{t('Everyday goodness.')}</b></span><small>{t('Proudly serving Theni.')}</small></div></aside>
      <div className="catalogue-results"><div className="catalogue-top"><div><span className="section-kicker">{t('YOUR EVERYDAY MARKET')}</span><h1>{params.get('search') ? t('Results for “{query}”', { query: params.get('search') }) : activeCategory?.name || t('All your essentials')}</h1><p aria-live="polite">{loading ? t('Finding your favourites…') : error ? t('Let’s get your shopping back on track.') : t(total === 1 ? '{count} product to make every day a little easier.' : '{count} products to make every day a little easier.', { count: total })}</p></div><label className="quick-sort"><SlidersHorizontal size={16} /><span className="sr-only">{t('Sort products')}</span><select aria-label={t('Sort products')} value={params.get('ordering') || ''} onChange={e => setParam('ordering', e.target.value)}><option value="">{t('Recommended')}</option><option value="price">{t('Price: low to high')}</option><option value="-price">{t('Price: high to low')}</option><option value="name">{t('Name: A to Z')}</option></select></label></div>
        {brands.length > 0 && <label className="brand-filter">{t('Brand')} <select value={params.get('brand') || ''} onChange={event => setParam('brand', event.target.value)}><option value="">{t('All brands')}</option>{brands.map(brand => <option key={brand}>{brand}</option>)}</select></label>}<div className="catalogue-collection-row"><div className="collection-chips" aria-label={t('Product collections')}>{[['', t('All products')], ['deals', t('Offers')], ['buy-again', t('Buy again')], ['fast-moving', t('Popular purchases')]].map(([value, label]) => <button key={value} aria-pressed={(params.get('collection') || '') === value} onClick={() => setParam('collection', value)}>{label}</button>)}</div>{params.get('search') && <button className="clear-query" onClick={() => setParam('search', '')}><X size={14} /> {t('Clear search')}</button>}</div>
        {error ? <div className="shop-load-error"><ErrorState message={error} /><button className="button secondary" onClick={() => { setRetry(v => v + 1); refreshCategories() }}>{t('Try again')}</button></div> : loading ? <ProductSkeletons count={12} /> : products.length ? <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-state"><Search size={35} /><h2>{t('No matches this time')}</h2><p>{t('Try another search or explore a different category.')}</p><button className="button primary" onClick={() => setParams({})}>{t('Browse all products')} <ArrowRight size={16} /></button></div>}
        {!loading && !error && total > 0 && <nav className="pagination-controls" aria-label={t('Product pages')}><button className="button secondary" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}>{t('Previous')}</button><span aria-live="polite">{t('Page')} {page} {t('of')} {totalPages}</span><button className="button secondary" disabled={!hasNext} onClick={() => setParam('page', String(page + 1))}>{t('Next')}</button></nav>}
        <p className="catalogue-footnote">{t('Your neighbourhood favourites, all in one place. Prices and availability are confirmed at checkout.')}</p>
      </div>
    </div>
  </section>
}
