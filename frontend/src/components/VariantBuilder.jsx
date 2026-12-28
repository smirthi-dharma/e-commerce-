import { useState } from 'react'
import '../variants.css'
import { Plus, Trash2, X } from 'lucide-react'
import { MAX_VARIANTS, MAX_VARIANT_TYPES, VARIANT_TYPES, addValue, optionLabel, presetsFor } from '../utils/productVariants'

const knownType = (name) => VARIANT_TYPES.some((type) => type.name === name)
const fieldLabels = { sku: 'SKU', price: 'Price', mrp: 'MRP', stock: 'Stock', variant_options: 'Options', image: 'Photo', non_field_errors: '' }
const flatMessages = (value) => (Array.isArray(value) ? value.flatMap(flatMessages) : value && typeof value === 'object' ? Object.values(value).flatMap(flatMessages) : [String(value)])

export function rowErrorText(errors) {
  if (!errors) return ''
  return Object.entries(errors).map(([field, messages]) => {
    const label = fieldLabels[field] ?? field.replace(/_/g, ' ')
    return `${label ? `${label}: ` : ''}${flatMessages(messages)[0]}`
  }).join(' · ')
}

function ValueEntry({ type, onAdd }) {
  const [text, setText] = useState('')
  const commit = () => {
    onAdd(text.split(','))
    setText('')
  }
  const placeholder = type.name === 'Flavour' ? 'e.g. Bubbly, Fruit & Nut' : presetsFor(type.name)[0] ? `e.g. ${presetsFor(type.name).slice(0, 3).join(', ')}` : 'Type a value'
  return <div className="variant-value-entry">
    <input aria-label={`Add a ${type.name || 'variant'} value`} value={text} placeholder={placeholder} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); commit() } }} />
    <button type="button" className="button secondary small" onClick={commit} disabled={!text.trim()}>Add</button>
  </div>
}

export default function VariantBuilder({ types, onTypesChange, rows, onRowsChange, fill, onFillChange, errors = {} }) {
  const updateType = (index, change) => onTypesChange(types.map((type, i) => (i === index ? { ...type, ...change } : type)))
  const unusedType = VARIANT_TYPES.find((option) => !types.some((type) => type.name === option.name))
  const updateRow = (key, change) => onRowsChange(rows.map((row) => (row.key === key ? { ...row, ...change } : row)))
  const included = rows.filter((row) => row.included)
  const applyToAll = () => onRowsChange(rows.map((row) => ({ ...row, ...Object.fromEntries(Object.entries(fill).filter(([, value]) => value !== '')) })))

  return <div className="variant-builder">
    <p className="fine-print">Each option becomes its own item with its own SKU, price and stock, and shoppers choose it on the product page. Examples: a T-shirt in sizes S–XL and several colours, Dairy Milk in Bubbly or Fruit &amp; Nut, rice in 500 g, 1 kg and 5 kg.</p>
    {types.map((type, index) => <div className="variant-type" key={index}>
      <div className="variant-type-head">
        <label className="field"><span>Variant type {index + 1}</span>
          <select value={type.custom ? 'custom' : type.name} onChange={(event) => updateType(index, event.target.value === 'custom' ? { name: '', custom: true } : { name: event.target.value, custom: false })}>
            {VARIANT_TYPES.map((option) => <option key={option.name} value={option.name} disabled={option.name !== type.name && types.some((other) => other.name === option.name)}>{option.name}</option>)}
            <option value="custom">Other (name it yourself)</option>
          </select>
        </label>
        {type.custom && <label className="field"><span>Type name</span><input required value={type.name} maxLength={30} placeholder="e.g. Fit, Material, Style" onChange={(event) => updateType(index, { name: event.target.value })} /></label>}
        {types.length > 1 && <button type="button" className="icon-button" aria-label={`Remove variant type ${type.name || index + 1}`} onClick={() => onTypesChange(types.filter((_, i) => i !== index))}><Trash2 size={16} /></button>}
      </div>
      {type.values.length > 0 && <ul className="variant-chips" aria-label={`${type.name || 'Variant'} values`}>{type.values.map((value) => <li key={value}>{value}<button type="button" aria-label={`Remove ${value}`} onClick={() => updateType(index, { values: type.values.filter((existing) => existing !== value) })}><X size={12} /></button></li>)}</ul>}
      <ValueEntry type={type} onAdd={(parts) => updateType(index, { values: parts.reduce(addValue, type.values) })} />
      {presetsFor(type.name).some((preset) => !type.values.includes(preset)) && <div className="variant-presets"><small>Quick add:</small>{presetsFor(type.name).filter((preset) => !type.values.includes(preset)).map((preset) => <button type="button" key={preset} onClick={() => updateType(index, { values: addValue(type.values, preset) })}>+ {preset}</button>)}</div>}
    </div>)}
    {types.length < MAX_VARIANT_TYPES && <button type="button" className="button secondary small" onClick={() => onTypesChange([...types, unusedType ? { name: unusedType.name, values: [], custom: false } : { name: '', values: [], custom: true }])}><Plus size={14} /> Add another variant type</button>}

    {rows.length > 0 && <>
      <div className="variant-fill">
        <label className="field"><span>Price (₹)</span><input type="number" min="0" step="0.01" value={fill.price} onChange={(event) => onFillChange({ ...fill, price: event.target.value })} /></label>
        <label className="field"><span>MRP (₹)</span><input type="number" min="0" step="0.01" value={fill.mrp} onChange={(event) => onFillChange({ ...fill, mrp: event.target.value })} /></label>
        <label className="field"><span>Stock</span><input type="number" min="0" step="1" value={fill.stock} onChange={(event) => onFillChange({ ...fill, stock: event.target.value })} /></label>
        <button type="button" className="button secondary small" onClick={applyToAll}>Apply to all variants</button>
      </div>
      <div className="variant-grid-wrap"><table className="variant-grid">
        <thead><tr><th>Create</th><th>Variant</th><th>SKU</th><th>Price (₹)</th><th>MRP (₹)</th><th>Stock</th><th>Own photo</th></tr></thead>
        <tbody>{rows.map((row) => {
          const message = rowErrorText(errors[row.key])
          const label = optionLabel(row.options)
          return [<tr key={row.key} className={`${row.included ? '' : 'is-excluded'}${message ? ' has-error' : ''}`}>
            <td><input type="checkbox" aria-label={`Create ${label}`} checked={row.included} onChange={(event) => updateRow(row.key, { included: event.target.checked })} /></td>
            <th scope="row">{label}</th>
            <td><input aria-label={`SKU for ${label}`} required={row.included} value={row.sku} maxLength={40} onChange={(event) => updateRow(row.key, { sku: event.target.value, skuEdited: true })} /></td>
            <td><input aria-label={`Price for ${label}`} required={row.included} type="number" min="0" step="0.01" value={row.price} onChange={(event) => updateRow(row.key, { price: event.target.value })} /></td>
            <td><input aria-label={`MRP for ${label}`} type="number" min="0" step="0.01" value={row.mrp} onChange={(event) => updateRow(row.key, { mrp: event.target.value })} /></td>
            <td><input aria-label={`Stock for ${label}`} required={row.included} type="number" min="0" step="1" value={row.stock} onChange={(event) => updateRow(row.key, { stock: event.target.value })} /></td>
            <td><input aria-label={`Photo for ${label}`} type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(event) => updateRow(row.key, { image: event.target.files?.[0] || null })} /></td>
          </tr>, message && <tr key={`${row.key}-error`} className="variant-row-error"><td colSpan={7} role="alert">{label}: {message}</td></tr>]
        })}</tbody>
      </table></div>
      <p className="fine-print">{included.length} of {rows.length} variants will be created. Untick a row to skip a combination you don't sell. Leave “Own photo” empty to use the main product image.</p>
      {included.length > MAX_VARIANTS && <p className="notice" role="alert">Create at most {MAX_VARIANTS} variants at a time. Untick some rows or remove values.</p>}
    </>}
    {!rows.length && <p className="fine-print">Add at least one value above to see the variants.</p>}
  </div>
}

// Edits the options of one existing variant, e.g. Size = M, Colour = Red.
export function VariantOptionsEditor({ value, onChange }) {
  const entries = Object.entries(value || {})
  const [draft, setDraft] = useState(entries.length ? entries : [])
  const publish = (next) => { setDraft(next); onChange(Object.fromEntries(next.filter(([name, option]) => name.trim() && option.trim()))) }
  return <div className="variant-options-editor">
    {draft.map(([name, option], index) => <div className="variant-option-row" key={index}>
      <label className="field"><span>Variant type</span><input list="variant-type-names" value={name} maxLength={30} placeholder="e.g. Size" onChange={(event) => publish(draft.map((entry, i) => (i === index ? [event.target.value, entry[1]] : entry)))} /></label>
      <label className="field"><span>Value</span><input value={option} maxLength={40} placeholder="e.g. M" onChange={(event) => publish(draft.map((entry, i) => (i === index ? [entry[0], event.target.value] : entry)))} /></label>
      <button type="button" className="icon-button" aria-label={`Remove ${name || 'option'}`} onClick={() => publish(draft.filter((_, i) => i !== index))}><Trash2 size={16} /></button>
    </div>)}
    <datalist id="variant-type-names">{VARIANT_TYPES.map((type) => <option key={type.name} value={type.name} />)}</datalist>
    {draft.length < MAX_VARIANT_TYPES && <button type="button" className="button secondary small" onClick={() => setDraft([...draft, [knownType('Size') && !draft.some(([name]) => name === 'Size') ? 'Size' : '', '']])}><Plus size={14} /> Add an option</button>}
  </div>
}
