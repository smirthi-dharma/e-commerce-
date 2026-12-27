import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Copy, ListPlus, Plus, ShoppingBasket } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../services/api'
import { listNames, readList, saveList } from '../services/shoppingLists'
import { maxListSize, orderLines } from '../utils/shoppingLists'
import { listText as t } from '../utils/shoppingListText'
import '../shopping-lists.css'

const icons = { create: Plus, basket: ShoppingBasket, copy: Copy, product: ListPlus, order: ListPlus }

export default function SaveListButton({ source, product, order, list, basket, onSaved, disabled }) {
  const { user } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(null)
  const Icon = icons[source]
  const label = t[source]
  if (!user) return <Link className="text-link" to="/login" state={{ from: location.pathname + location.search }}>{t.signIn}</Link>

  return <>
    <button type="button" className={`button small ${source === 'create' ? 'primary' : 'secondary'}`}
      aria-haspopup="dialog" disabled={disabled} onClick={() => { setSaved(null); setOpen(true) }}>
      <Icon size={16} aria-hidden="true" />{label}
    </button>
    {saved && <span className="sl-success" role="status">{t.saved} <Link className="text-link" to={`/account/shopping-lists?list=${saved}`}>{t.view}</Link></span>}
    {open && <SaveDialog {...{ source, product, order, list, basket }} close={() => setOpen(false)} complete={result => {
      setOpen(false)
      if (onSaved) onSaved(result)
      else setSaved(result.id)
    }} />}
  </>
}

function SaveDialog({ source, product, order, list, basket, close, complete }) {
  const dialog = useRef(null)
  const titleId = useId()
  const [options, setOptions] = useState([])
  const [target, setTarget] = useState('')
  const [name, setName] = useState(() => (list ? t.copyName(list.name) : order ? t.orderName(order.order_number) : '').slice(0, 80))
  const [loading, setLoading] = useState(Boolean(product))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  useEffect(() => {
    if (!product) return
    const controller = new AbortController()
    listNames(controller.signal).then(names => {
      setOptions(names)
      if (names.length) setTarget(String(names[0].id))
    }).catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [product])

  const items = product ? [{ product_id: product.id, quantity: 1 }]
    : order ? orderLines(order.items)
    : basket ? basket.map(item => ({ product_id: item.id, quantity: item.quantity }))
    : list?.items || []
  const problem = items.length > maxListSize ? t.full : order && !items.length ? t.noProducts : ''

  const submit = async event => {
    event.preventDefault()
    if (busy || loading || problem || (!target && !name.trim())) return
    setBusy(true)
    setError('')
    try {
      if (target) {
        const current = await readList(target)
        if (current.items.some(item => item.product_id === product.id)) return setError(t.already)
        if (current.items.length >= maxListSize) return setError(t.full)
        complete(await saveList({ ...current, items: [...current.items, ...items] }))
      } else {
        complete(await saveList({ name, items }))
      }
    } catch (e) { setError(errorMessage(e)) }
    finally { setBusy(false) }
  }

  return <dialog className="sl-dialog" ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <form onSubmit={submit}>
      <h2 id={titleId}>{source === 'create' ? t.newList : t[source]}</h2>
      {product && <p>{product.name}</p>}
      {order?.items.some(item => !item.product_id) && <p>{t.orderMissing}</p>}
      {loading ? <p role="status">{t.loading}</p> : <>
        {options.length > 0 && <label className="field">{t.choose}
          <select disabled={busy} value={target} onChange={event => { setTarget(event.target.value); setError('') }}>
            {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
            <option value="">{t.newList}</option>
          </select>
        </label>}
        {!target && <label className="field">{t.name}
          <input required autoFocus maxLength={80} placeholder={t.example} disabled={busy} value={name} onChange={event => setName(event.target.value)} />
        </label>}
      </>}
      {(error || problem) && <p role="alert" className="notice error">{error || problem}</p>}
      <div className="sl-actions">
        <button className="button secondary" type="button" disabled={busy} onClick={close}>{t.cancel}</button>
        <button className="button primary" disabled={busy || loading || !!problem || (!target && !name.trim())}>{busy ? t.saving : t.save}</button>
      </div>
    </form>
  </dialog>
}
