import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ClipboardList, Minus, PackageX, Pencil, Plus, ShoppingBasket, Trash2 } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { ErrorState, Loading, ProductImage } from '../components/Shared'
import { money } from '../components/StorefrontTools'
import SaveListButton from '../components/SaveListButton'
import ListProductSearch from '../components/ListProductSearch'
import { errorMessage } from '../services/api'
import { deleteList, listNames, readList, saveList } from '../services/shoppingLists'
import { basketAdditions, chooseProduct, listRows, maxListSize, maxQuantity } from '../utils/shoppingLists'
import { listText as t } from '../utils/shoppingListText'

export default function ShoppingLists() {
  const cart = useCart()
  const basket = useRef(cart.items)
  useEffect(() => { basket.current = cart.items }, [cart.items])
  const [params, setParams] = useSearchParams()
  const [names, setNames] = useState([])
  const [list, setList] = useState(null)
  const [draft, setDraft] = useState(null)
  const [replaceId, setReplaceId] = useState(null)
  const [busy, setBusy] = useState('loading')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [retry, setRetry] = useState(0)
  const selected = Number(params.get('list'))

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      setBusy('loading')
      setError('')
      setDraft(null)
      setReplaceId(null)
      try {
        const choices = await listNames(signal)
        const active = choices.find(item => item.id === selected) || choices[0]
        const detail = active ? await readList(active.id, signal) : null
        if (!signal.aborted) {
          setNames(choices)
          setList(detail)
        }
      } catch (e) {
        if (!signal.aborted) { setList(null); setError(errorMessage(e)) }
      } finally { if (!signal.aborted) setBusy('') }
    }
    load()
    return () => controller.abort()
  }, [selected, retry])

  const select = id => {
    setNotice(null)
    setParams(id ? { list: id } : {}, { replace: true })
  }
  const created = result => {
    select(result.id)
    setNotice({ text: t.saved })
  }
  const update = async (action, operation) => {
    setBusy(action)
    setError('')
    setNotice(null)
    try { await operation() }
    catch (e) { setError(errorMessage(e)) }
    finally { setBusy('') }
  }
  const save = () => update('saving', async () => {
    const saved = await saveList(draft)
    setList(saved)
    setNames(previous => previous.map(item => item.id === saved.id ? { id: saved.id, name: saved.name } : item))
    setDraft(null)
    setReplaceId(null)
    setNotice({ text: t.saved })
  })
  const remove = () => {
    if (!window.confirm(t.confirmDelete(list.name))) return
    update('deleting', async () => {
      await deleteList(list.id)
      select(null)
      setRetry(value => value + 1)
      setNotice({ text: t.deleted })
    })
  }
  const addToBasket = () => update('adding', async () => {
    const current = await readList(list.id)
    setList(current)
    if (current.updated_at !== list.updated_at) {
      setNames(previous => previous.map(item => item.id === current.id ? { id: current.id, name: current.name } : item))
      setNotice({ text: t.updated })
      return
    }
    const { additions, added, requested } = basketAdditions(current, basket.current)
    additions.forEach(({ product, quantity }) => cart.add(product, quantity))
    setNotice({ text: t.added(added, requested), basket: true })
  })

  const shown = draft || list
  const rows = shown ? listRows(shown) : []
  const available = rows.reduce((sum, row) => sum + row.available, 0)
  const requested = rows.reduce((sum, row) => sum + row.quantity, 0)
  const total = rows.reduce((sum, row) => sum + row.cost, 0)
  const changeLine = (id, quantity) => {
    const items = quantity === 0
      ? draft.items.filter(item => item.product_id !== id)
      : draft.items.map(item => item.product_id === id ? { ...item, quantity } : item)
    setDraft({ ...draft, items })
    if (id === replaceId && !quantity) setReplaceId(null)
  }
  const picker = row => <ListProductSearch disabled={!!busy} items={draft.items} replace={row}
    onClose={() => setReplaceId(null)}
    onSelect={product => { setDraft(chooseProduct(draft, product, row?.id)); setReplaceId(null) }} />

  return <section className="wrap section sl-page" data-editing={!!draft}>
    <Link className="text-link" to="/account"><ArrowLeft size={15} /> {t.back}</Link>
    <div className="sl-heading">
      <h1>{t.heading}</h1>
      <div className="sl-actions">
        {cart.items.length > 0 && <SaveListButton source="basket" basket={cart.items} disabled={!!busy || !!draft} onSaved={created} />}
        <SaveListButton source="create" disabled={!!busy || !!draft} onSaved={created} />
      </div>
    </div>
    {error && <div className="sl-actions"><ErrorState message={error} />
      <button type="button" className="text-button" disabled={!!busy} onClick={() => setRetry(value => value + 1)}>{draft ? t.reload : t.retry}</button>
    </div>}
    {notice && <p className="sl-notice" role="status">{notice.text} {notice.basket && <Link className="text-link" to="/cart">{t.viewBasket}</Link>}</p>}
    {busy === 'loading' ? <Loading label={t.loading} /> : !shown ? !error && <div className="sl-empty">
      <ClipboardList size={34} /><h2>{t.empty}</h2><p>{t.intro}</p>
    </div> : <div className="sl-layout">
      <nav className="sl-nav" aria-label={t.title}>
        {names.map(item => <button key={item.id} aria-current={list.id === item.id ? 'true' : undefined}
          disabled={!!draft || !!busy} onClick={() => select(item.id)}>
          <ClipboardList size={17} /><span>{item.name}</span>
        </button>)}
      </nav>
      <article className="sl-panel">
        <div className="sl-heading">
          {draft ? <label className="field">{t.name}<input required maxLength={80} disabled={!!busy}
            value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
            : <div><h2>{shown.name}</h2><small>{t.available(available, requested)}</small></div>}
          {draft ? <div className="sl-actions">
            <button type="button" className="button secondary small" disabled={!!busy} onClick={() => { setDraft(null); setReplaceId(null); setError('') }}>{t.cancel}</button>
            <button type="button" className="button primary small" disabled={!draft.name.trim() || !!busy} onClick={save}>
              <Check size={16} />{busy ? t.saving : t.saveChanges}
            </button>
          </div> : <div className="sl-actions">
            <button type="button" className="button secondary small" disabled={!!busy} onClick={() => { setDraft(list); setNotice(null); setError('') }}><Pencil size={15} />{t.edit}</button>
            <SaveListButton source="copy" list={list} onSaved={created} disabled={!!busy} />
            <button type="button" className="sl-icon" title={t.delete} aria-label={t.delete} disabled={!!busy} onClick={remove}><Trash2 size={17} /></button>
          </div>}
        </div>
        {draft && replaceId == null && (rows.length >= maxListSize ? <p>{t.full}</p> : picker())}
        {!rows.length && !draft && <p className="sl-empty">{t.emptyList}</p>}
        <ul className="sl-rows">
          {rows.map(row => {
            const name = row.name || t.unlisted(row.id)
            const low = row.available < row.quantity
            return <li key={row.id}>
              <div className="sl-row">
                <div className="sl-photo">{row.product ? <ProductImage product={row.product} /> : <PackageX size={23} />}</div>
                <div className="sl-info">
                  <strong>{!draft && row.product ? <Link to={`/products/${row.id}`}>{name}</Link> : name}</strong>
                  {row.product?.pack_size && <small>{row.product.pack_size}</small>}
                  {low && <small className="stock-note">{row.available ? t.remaining(row.available) : t.unavailable}</small>}
                  {low && draft && <button type="button" className="text-button" disabled={!!busy} onClick={() => setReplaceId(row.id)}>{t.replace}</button>}
                </div>
                {draft ? <div className="sl-step">
                  <button type="button" disabled={row.quantity <= 1 || !!busy} aria-label={t.decrease(name)} onClick={() => changeLine(row.id, row.quantity - 1)}><Minus size={14} /></button>
                  <span>{row.quantity}</span>
                  <button type="button" disabled={row.quantity >= maxQuantity || !!busy} aria-label={t.increase(name)} onClick={() => changeLine(row.id, row.quantity + 1)}><Plus size={14} /></button>
                </div> : <span>× {row.quantity}</span>}
                <strong className="sl-price">{row.available ? money(row.cost) : '—'}</strong>
                {draft && <button type="button" className="sl-icon" aria-label={t.remove(name)} disabled={!!busy} onClick={() => changeLine(row.id, 0)}><Trash2 size={16} /></button>}
              </div>
              {draft && replaceId === row.id && picker(row)}
            </li>
          })}
        </ul>
        <div className="sl-heading sl-total">
          <div><small>{t.estimate}</small><strong>{money(total)}</strong></div>
          {!draft && <button type="button" className="button primary" disabled={!!busy || !available} onClick={addToBasket}>
            <ShoppingBasket size={17} />{busy === 'adding' ? t.adding : t.addBasket}
          </button>}
        </div>
        <small>{t.note}</small>
      </article>
    </div>}
  </section>
}
