import { useEffect, useRef, useState } from 'react'
import { Box as BoxIcon, Pencil, Plus } from 'lucide-react'
import api, { errorMessage } from '../services/api'
import { ErrorState, Loading } from '../components/Shared'
import VariantBuilder, { VariantOptionsEditor } from '../components/VariantBuilder'
import { MAX_VARIANTS, VARIANT_TYPES, buildRows, optionLabel } from '../utils/productVariants'

const emptyProduct = { brand: '', variant_group: '', variant_options: {}, search_keywords: '', unit_price_label: '', ingredients: '', nutrition: '', storage_instructions: '', gallery: [], best_before: '', name: '', sku: '', slug: '', description: '', pack_size: '', badge: '', regular_price: '', image_is_illustration: false, remove_image: false, price: '', wholesale_price: '', wholesale_min_quantity: '', mrp: '', mrp_is_sample: false, stock: 0, image_url: '', category: '', is_active: true, is_featured: false }
const makeSlug = (name) => name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
const emptyFill = { price: '', mrp: '', stock: '' }
// Fields every variant shares; price, MRP, stock and SKU are set per variant.
const SHARED_VARIANT_FIELDS = ['name', 'category', 'brand', 'description', 'search_keywords', 'unit_price_label', 'ingredients', 'nutrition', 'storage_instructions', 'gallery', 'best_before', 'badge', 'image_url', 'image_is_illustration', 'is_active', 'is_featured', 'pack_size', 'variant_group']
// A sensible first variant type for the chosen category; the admin can change it.
function suggestedVariantType(categoryName = '') {
  const name = categoryName.toLowerCase()
  if (/cloth|apparel|fashion|wear|shirt|dress|shoe|footwear|kurti|saree/.test(name)) return 'Size'
  if (/chocolate|sweet|snack|biscuit|ice cream|candy|confection/.test(name)) return 'Flavour'
  if (/milk|oil|juice|drink|beverage|water|ghee/.test(name)) return 'Volume'
  if (/rice|grain|atta|flour|dal|pulse|sugar|salt|spice|masala|vegetable|fruit|staple/.test(name)) return 'Weight'
  return 'Size'
}
const baseName = (product) => {
  const label = optionLabel(product.variant_options)
  return label && product.name.endsWith(` – ${label}`) ? product.name.slice(0, -(label.length + 3)) : product.name
}

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ count: 0, next: null, previous: null })
  const [form, setForm] = useState(emptyProduct)
  const [imageFile, setImageFile] = useState(null)
  const imageInput = useRef(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [categoryName, setCategoryName] = useState('')
  const [categoryImage, setCategoryImage] = useState('')
  const [editingCategory, setEditingCategory] = useState(null)
  const [error, setError] = useState('')
  const [statusBusy, setStatusBusy] = useState('')
  const [loading, setLoading] = useState(true)
  const [variantsOn, setVariantsOn] = useState(false)
  const [variantTypes, setVariantTypes] = useState([])
  const [variantRows, setVariantRows] = useState([])
  const [variantFill, setVariantFill] = useState(emptyFill)
  const [variantErrors, setVariantErrors] = useState({})
  const [siblings, setSiblings] = useState([])
  useEffect(() => {
    if (variantsOn) setVariantRows((rows) => buildRows(variantTypes, rows, { skuPrefix: form.sku, ...variantFill }))
  }, [variantsOn, variantTypes, form.sku])
  useEffect(() => {
    if (!editing || !form.variant_group) { setSiblings([]); return }
    const controller = new AbortController()
    api.get('/admin/products/', { params: { variant_group: form.variant_group, page_size: 100 }, signal: controller.signal })
      .then(({ data }) => setSiblings((data.results || data).filter((item) => item.id !== editing)))
      .catch(() => { if (!controller.signal.aborted) setSiblings([]) })
    return () => controller.abort()
  }, [editing, form.variant_group])
  const resetVariants = () => { setVariantsOn(false); setVariantTypes([]); setVariantRows([]); setVariantFill(emptyFill); setVariantErrors({}) }
  const toggleVariants = (on) => {
    setVariantErrors({})
    if (!on) { resetVariants(); return }
    const category = categories.find((cat) => String(cat.id) === String(form.category))
    setVariantTypes([{ name: suggestedVariantType(category?.name), values: [], custom: false }])
    setVariantFill({ price: form.price === '' ? '' : String(form.price), mrp: form.mrp ? String(form.mrp) : '', stock: form.stock ? String(form.stock) : '' })
    setVariantsOn(true)
  }
  const closeForm = () => { setEditing(null); setForm(emptyProduct); setImageFile(null); if (imageInput.current) imageInput.current.value = ''; resetVariants(); setFormOpen(false) }
  const startAddingVariants = (product) => {
    const known = (name) => VARIANT_TYPES.some((type) => type.name === name)
    const names = Object.keys(product.variant_options || {})
    setEditing(null); setImageFile(null); if (imageInput.current) imageInput.current.value = ''
    setForm({ ...emptyProduct, ...Object.fromEntries(SHARED_VARIANT_FIELDS.map((key) => [key, product[key] ?? emptyProduct[key]])), name: baseName(product), category: String(product.category), badge: '', sku: product.sku.split('-')[0], variant_group: product.variant_group || makeSlug(baseName(product)) })
    setVariantTypes(names.length ? names.map((name) => ({ name, values: [], custom: !known(name) })) : [{ name: 'Size', values: [], custom: false }])
    setVariantRows([]); setVariantErrors({}); setVariantFill({ price: String(product.price), mrp: product.mrp ? String(product.mrp) : '', stock: '' })
    setVariantsOn(true); setFormOpen(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const submitVariants = async () => {
    const chosen = variantRows.filter((row) => row.included)
    if (!chosen.length) { setError('Add at least one variant value, or untick “This product comes in options”.'); return }
    if (chosen.length > MAX_VARIANTS) { setError(`Create at most ${MAX_VARIANTS} variants at a time.`); return }
    const shared = Object.fromEntries(SHARED_VARIANT_FIELDS.map((key) => [key, form[key]]))
    Object.assign(shared, { category: Number(form.category), best_before: form.best_before || null, image_url: form.remove_image ? '' : form.image_url || '' })
    const data = new FormData()
    data.append('product', JSON.stringify(shared))
    data.append('variants', JSON.stringify(chosen.map((row) => ({ variant_options: row.options, sku: row.sku.trim(), price: row.price, mrp: row.mrp === '' ? null : row.mrp, stock: Number(row.stock) }))))
    if (imageFile) data.append('image', imageFile)
    chosen.forEach((row, index) => { if (row.image) data.append(`variant_image_${index}`, row.image) })
    try {
      await api.post('/admin/products/bulk-variants/', data)
      setForm(emptyProduct); setImageFile(null); imageInput.current.value = ''; resetVariants(); setFormOpen(false); await load()
    } catch (e) {
      const rowErrors = e?.response?.data?.variants
      if (rowErrors && !Array.isArray(rowErrors) && typeof rowErrors === 'object') {
        setVariantErrors(Object.fromEntries(Object.entries(rowErrors).map(([index, value]) => [chosen[Number(index)]?.key, value]).filter(([key]) => key)))
        setError('Some variants need attention. Nothing was saved yet; fix the highlighted rows and try again.')
      } else setError(errorMessage(e))
    }
  }
  const load = (pageNumber = page, searchTerm = search) => {
    setLoading(true)
    setError('')
    return Promise.all([
      api.get('/admin/products/', { params: { page: pageNumber, search: searchTerm } }),
      api.get('/admin/categories/'),
    ]).then(([p, c]) => {
      setProducts(p.data.results || p.data)
      setPagination({ count: p.data.count ?? p.data.length, next: p.data.next ?? null, previous: p.data.previous ?? null })
      setCategories(c.data.results || c.data)
      setPage(pageNumber)
    }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])
  const submitProduct = async (event) => {
    event.preventDefault(); setError(''); setVariantErrors({})
    if (variantsOn && !editing) { await submitVariants(); return }
    const payload = { ...form, slug: form.slug || makeSlug(form.name), best_before: form.best_before || '', mrp: form.mrp || null, regular_price: form.regular_price || null, wholesale_price: form.wholesale_price === '' ? null : form.wholesale_price, wholesale_min_quantity: form.wholesale_min_quantity === '' ? null : Number(form.wholesale_min_quantity), category: Number(form.category), stock: Number(form.stock), price: Number(form.price) }
    const data = new FormData()
    Object.entries(payload).filter(([key]) => key !== 'variants').forEach(([key, value]) => data.append(key, key === 'gallery' || key === 'variant_options' ? JSON.stringify(value || (key === 'gallery' ? [] : {})) : value ?? ''))
    if (imageFile) data.append('image', imageFile)
    try {
      if (editing) await api.patch(`/admin/products/${editing}/`, data)
      else await api.post('/admin/products/', data)
      setForm(emptyProduct); setImageFile(null); imageInput.current.value = ''; setEditing(null); setFormOpen(false); await load()
    } catch (e) { setError(errorMessage(e)) }
  }
  const editProduct = (product) => {
    resetVariants()
    setEditing(product.id)
    setImageFile(null)
    if (imageInput.current) imageInput.current.value = ''
    setFormOpen(true)
    setForm({ ...product, variant_options: product.variant_options || {}, category: String(product.category), price: String(product.price), mrp: product.mrp || '', regular_price: product.regular_price || '', remove_image: false, wholesale_price: product.wholesale_price ?? '', wholesale_min_quantity: product.wholesale_min_quantity ?? '', stock: product.stock })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const removeItem = async (kind, item) => {
    if (!window.confirm(`Remove ${item.name}? Products used in orders will be deactivated to preserve history. Categories must be empty before removal.`)) return
    setError('')
    try { await api.delete(`/admin/${kind}/${item.id}/`); await load(1) }
    catch (e) { setError(errorMessage(e)) }
  }
  const toggleProduct = async (product) => {
    const key = `product-${product.id}`
    setStatusBusy(key); setError('')
    try { await api.patch(`/admin/products/${product.id}/`, { is_active: !product.is_active }); await load() }
    catch (e) { setError(errorMessage(e)) } finally { setStatusBusy('') }
  }
  const toggleCategory = async (category) => {
    const key = `category-${category.id}`
    setStatusBusy(key); setError('')
    try { await api.patch(`/admin/categories/${category.id}/`, { is_active: !category.is_active }); await load() }
    catch (e) { setError(errorMessage(e)) } finally { setStatusBusy('') }
  }
  const searchProducts = (event) => {
    event.preventDefault()
    setSearch(searchInput)
    load(1, searchInput)
  }
  const submitCategory = async (event) => {
    event.preventDefault(); setError('')
    const payload = { name: categoryName.trim(), image_url: categoryImage, slug: makeSlug(categoryName), ...(!editingCategory && { is_active: true }) }
    try {
      if (editingCategory) await api.patch(`/admin/categories/${editingCategory}/`, payload)
      else await api.post('/admin/categories/', payload)
      setCategoryName(''); setCategoryImage(''); setEditingCategory(null); await load()
    } catch (e) { setError(errorMessage(e)) }
  }
  if (loading) return <Loading />
  const bulkVariants = variantsOn && !editing
  return <section className="wrap section admin-page"><span className="eyebrow">STORE MANAGEMENT</span><h1>Products & categories</h1>{error && <ErrorState message={error} />}
    <button type="button" className="button primary admin-product-form-toggle" aria-expanded={formOpen} onClick={() => setFormOpen((open) => !open)}>{formOpen ? 'Close product form' : editing ? 'Continue editing product' : 'Add a product'}</button>
    <div className="admin-edit-grid">
      <form className={`checkout-form admin-product-form${formOpen ? ' is-open' : ''}${bulkVariants ? ' has-variants' : ''}`} onSubmit={submitProduct}><h2>{editing ? 'Edit product' : 'Add a product'}</h2><label className="field"><span>Product name</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: editing ? form.slug : makeSlug(e.target.value) })} /></label><label className="field"><span>{bulkVariants ? 'SKU prefix (each variant gets its own SKU below)' : 'SKU'}</span><input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></label><label className="field"><span>Category</span><select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="">Choose a category</option>{categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}{cat.is_active ? '' : ' (inactive)'}</option>)}</select></label>
        <fieldset className="variant-section"><legend>Variants</legend>
          {editing ? <>
            <p className="fine-print">{form.variant_group ? 'This product is one variant in a group. Set what makes it different, e.g. Size = M or Flavour = Bubbly.' : 'Add options (e.g. Size = M) to make this product a variant, then add more variants to its group.'}</p>
            <VariantOptionsEditor key={editing} value={form.variant_options} onChange={(variant_options) => setForm((current) => ({ ...current, variant_options }))} />
            {siblings.length > 0 && <div className="variant-siblings"><strong>Other variants in this group</strong><ul>{siblings.map((item) => <li key={item.id}><span>{optionLabel(item.variant_options) || item.name}</span><small>₹{Number(item.price).toFixed(2)} · {item.stock} in stock{item.is_active ? '' : ' · inactive'}</small><button type="button" className="text-link" onClick={() => editProduct(item)}>Edit</button></li>)}</ul></div>}
            <button type="button" className="button secondary small" onClick={() => startAddingVariants(form)}><Plus size={14} /> Add more variants of this product</button>
          </> : <>
            <label className="check-field"><input type="checkbox" checked={variantsOn} onChange={(event) => toggleVariants(event.target.checked)} /> This product comes in options: sizes, colours, flavours, weights…</label>
            {variantsOn && form.variant_group && <p className="fine-print">These will join the existing variant group “{form.variant_group}”.</p>}
            {variantsOn && <VariantBuilder types={variantTypes} onTypesChange={setVariantTypes} rows={variantRows} onRowsChange={setVariantRows} fill={variantFill} onFillChange={setVariantFill} errors={variantErrors} />}
          </>}
        </fieldset>
        {!bulkVariants && <div className="inline-fields"><label className="field"><span>Retail price (₹)</span><input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label><label className="field"><span>MRP (₹)</span><input type="number" min="0" step="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} /></label><label className="field"><span>Stock</span><input required type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label></div>}{[['brand','Brand'],['variant_group','Variant group (products with the same value are shown as options of each other)'],['search_keywords','Search aliases (Tamil / English)'],['unit_price_label','Unit price label'],['ingredients','Ingredients'],['nutrition','Nutrition'],['storage_instructions','Storage instructions'],['best_before','Sell-by date (stop sales after this date)']].filter(([key]) => !(bulkVariants && key === 'variant_group')).map(([key,label]) => <label className="field" key={key}><span>{label}</span><input type={key === 'best_before' ? 'date' : 'text'} value={form[key] || ''} onChange={event => setForm({...form,[key]:event.target.value})} /></label>)}<label className="field"><span>Additional product photo URLs (one per line, up to 8)</span><textarea value={(form.gallery || []).join('\n')} onChange={event => setForm({...form,gallery:event.target.value.split('\n').filter(Boolean)})} /></label>{!bulkVariants && <><label className="field"><span>Wholesale price (₹)</span><input type="number" min="0" step="0.01" value={form.wholesale_price} onChange={(e) => setForm({ ...form, wholesale_price: e.target.value })} /><small>Per-unit price shoppers get once they reach the minimum quantity below. Must be lower than the retail price. Leave blank for no wholesale rate.</small></label><label className="field"><span>Wholesale minimum quantity</span><input type="number" min="2" max="99" step="1" value={form.wholesale_min_quantity} onChange={(e) => setForm({ ...form, wholesale_min_quantity: e.target.value })} /><small>Shoppers see the wholesale price once they add this many units (2–99). Both fields are needed.</small></label><label className="field"><span>Pack size</span><input value={form.pack_size || ''} placeholder="e.g. 1 kg, 500 ml, pack of 3" onChange={e => setForm({...form, pack_size:e.target.value})} /></label></>}
        <label className="check-field"><input type="checkbox" checked={form.mrp_is_sample || false} onChange={e => setForm({...form, mrp_is_sample:e.target.checked})} /> Demo MRP — owner verification pending</label><p className="fine-print">Replace sample MRP with the actual pack MRP and uncheck this option only after verification.</p>
        {!bulkVariants && <label className="field"><span>Previous selling price (₹)</span><input type="number" min="0" step="0.01" value={form.regular_price || ''} onChange={e => setForm({...form, regular_price:e.target.value})} /><small>Use only an actual previous price. Keep unverified MRPs marked as demo. Savings are calculated automatically.</small></label>}
        <label className="field"><span>Product badge</span><select value={form.badge || ''} onChange={e => setForm({...form, badge:e.target.value})}><option value="">No badge</option><option value="featured">Featured</option><option value="new_arrival">New Arrival</option><option value="special_offer">Special Offer</option><option value="popular">Popular · needs delivered sales</option><option value="best_seller">Best Seller · needs top-five sales</option></select><small>New Arrival expires after 30 days. Popular needs 5 delivered units in 30 days; Best Seller needs 10 units and a top-five position.</small></label>
        <label className="field"><span>Image URL</span><input type="url" value={form.remove_image ? '' : form.image_url || ''} onChange={e => setForm({...form,image_url:e.target.value,remove_image:false})} /><small>Use an HTTPS image you own or have permission to use, or upload below.</small></label>
        <label className="check-field"><input type="checkbox" checked={form.image_is_illustration || false} onChange={e => setForm({...form,image_is_illustration:e.target.checked})} /> Image is illustrative, not actual packaging</label>
        <label className="check-field"><input type="checkbox" checked={form.remove_image || false} onChange={e => setForm({...form,remove_image:e.target.checked})} /> Remove current image</label><label className="field"><span>Description</span><textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label className="field"><span>Product image</span><input ref={imageInput} type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] || null)} /><small>Choose a JPEG, PNG, GIF, or WebP image (maximum 5 MB).{imageFile ? ` Selected: ${imageFile.name}` : form.image_url ? ' Leave empty to keep the current image.' : ''}</small></label>{form.image_url && !imageFile && <img className="admin-product-image-preview" src={form.image_url} alt={`Current image for ${form.name}`} />}<label className="check-field"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Product active and eligible for sale</label><label className="check-field"><input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} /> Featured product</label><div className="form-actions"><button className="button primary"><Plus size={15} /> {editing ? 'Save changes' : bulkVariants ? ((count) => `Create ${count} variant${count === 1 ? '' : 's'}`)(variantRows.filter((row) => row.included).length) : 'Create product'}</button>{(editing || variantsOn) && <button className="button secondary" type="button" onClick={closeForm}>Cancel</button>}</div></form>
      <div className="checkout-form category-admin"><h2>Manage categories</h2><form onSubmit={submitCategory} className="category-form"><label className="field"><span>{editingCategory ? 'Edit category name' : 'New category name'}</span><input required value={categoryName} onChange={(e) => setCategoryName(e.target.value)} /></label><label className="field"><span>Category image URL</span><input type="url" value={categoryImage} onChange={event => setCategoryImage(event.target.value)} /></label><button className="button primary">{editingCategory ? 'Save category' : 'Add category'}</button></form><div className="admin-category-list">{categories.map((cat) => <div key={cat.id}><span><strong>{cat.name}</strong><small className={`status-label ${cat.is_active ? 'is-active' : 'is-inactive'}`}>{cat.is_active ? 'Active' : 'Inactive'}</small></span><button type="button" role="switch" aria-checked={cat.is_active} aria-label={`${cat.is_active ? 'Deactivate' : 'Activate'} category ${cat.name}`} disabled={statusBusy === `category-${cat.id}`} className={`visibility-switch${cat.is_active ? ' is-on' : ''}`} onClick={() => toggleCategory(cat)}>{cat.is_active ? 'ON' : 'OFF'}</button><button type="button" aria-label={`Edit ${cat.name}`} onClick={() => { setEditingCategory(cat.id); setCategoryName(cat.name); setCategoryImage(cat.image_url || '') }}><Pencil size={14} /></button><button type="button" className="text-link" onClick={() => removeItem('categories', cat)}>Remove</button></div>)}</div></div>
    </div>
    <div className="admin-list-heading"><h2>Product catalogue</h2><span>{pagination.count} products</span></div>
    <form className="admin-list-filters" onSubmit={searchProducts}><label className="field"><span>Search products</span><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Product name or SKU" /></label><button className="button primary">Search</button></form>
    <div className="admin-table-wrap admin-product-table"><table className="admin-table"><thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Retail price</th><th>Wholesale price (min qty)</th><th>Stock</th><th>Visibility</th><th>Actions</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td>{product.name}</td><td>{product.sku}</td><td>{product.category_name}</td><td>₹{Number(product.price).toFixed(2)}</td><td>{product.wholesale_price == null ? 'Not set' : `₹${Number(product.wholesale_price).toFixed(2)}${product.wholesale_min_quantity ? ` (${product.wholesale_min_quantity}+)` : ' (no min qty)'}`}</td><td>{product.stock}</td><td><div className="admin-visibility-control"><span className={`status-label ${product.is_active ? 'is-active' : 'is-inactive'}`}>{product.is_active ? 'Active' : 'Inactive'}</span><button type="button" role="switch" aria-checked={product.is_active} aria-label={`${product.is_active ? 'Deactivate' : 'Activate'} product ${product.name}`} disabled={statusBusy === `product-${product.id}`} className={`visibility-switch${product.is_active ? ' is-on' : ''}`} onClick={() => toggleProduct(product)}>{product.is_active ? 'ON' : 'OFF'}</button></div></td><td><button className="icon-button" aria-label={`Edit ${product.name}`} onClick={() => editProduct(product)}><Pencil size={16} /></button><button type="button" className="text-link" onClick={() => removeItem('products', product)}>Remove</button></td></tr>)}</tbody></table></div>
    <div className="admin-product-cards">{products.map((product) => <article className="admin-product-card" key={product.id}>
      {product.image_url ? <img src={product.image_url} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} /> : <span className="admin-product-placeholder"><BoxIcon /></span>}
      <div className="admin-product-info"><strong>{product.name}</strong><small>{product.sku} · {product.category_name}</small><span>₹{Number(product.price).toFixed(2)} · {product.stock} in stock</span><small>Wholesale: {product.wholesale_price == null ? 'Not set' : `₹${Number(product.wholesale_price).toFixed(2)}`}</small><span className={`status-label ${product.is_active ? 'is-active' : 'is-inactive'}`}>{product.is_active ? 'Active' : 'Inactive'}{product.stock === 0 ? ' · Out of stock' : ''}</span></div>
      <div className="admin-product-actions"><button type="button" role="switch" aria-checked={product.is_active} aria-label={`${product.is_active ? 'Deactivate' : 'Activate'} product ${product.name}`} disabled={statusBusy === `product-${product.id}`} className={`visibility-switch${product.is_active ? ' is-on' : ''}`} onClick={() => toggleProduct(product)}>{product.is_active ? 'ON' : 'OFF'}</button><button type="button" className="button secondary small" onClick={() => editProduct(product)}><Pencil size={15} /> Edit</button><button type="button" className="text-link" onClick={() => removeItem('products', product)}>Remove</button></div>
    </article>)}</div>
    <div className="admin-pagination"><span>{pagination.count} products · page {page}</span><div><button type="button" className="button secondary small" disabled={!pagination.previous} onClick={() => load(page - 1)}>Previous</button><button type="button" className="button secondary small" disabled={!pagination.next} onClick={() => load(page + 1)}>Next</button></div></div>
  </section>
}
