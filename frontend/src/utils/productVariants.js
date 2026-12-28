// Product variants: one product per option combination (e.g. Size M + Colour Red),
// each with its own SKU, price and stock. These helpers build the admin grid and
// drive the option picker on the product page.

export const MAX_VARIANT_TYPES = 3
export const MAX_VARIANTS = 50

export const VARIANT_TYPES = [
  { name: 'Size', presets: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  { name: 'Colour', presets: ['Black', 'White', 'Red', 'Blue', 'Green', 'Yellow'] },
  { name: 'Flavour', presets: [] },
  { name: 'Weight', presets: ['100 g', '250 g', '500 g', '1 kg', '2 kg', '5 kg'] },
  { name: 'Volume', presets: ['200 ml', '500 ml', '1 L', '2 L'] },
  { name: 'Pack of', presets: ['1', '2', '3', '6', '12'] },
]

export const presetsFor = (name) => VARIANT_TYPES.find((type) => type.name.toLowerCase() === String(name || '').trim().toLowerCase())?.presets || []

export const optionLabel = (options) => Object.values(options || {}).join(' / ')

export const comboKey = (options) => JSON.stringify(Object.entries(options).map(([name, value]) => [name.toLowerCase(), value.toLowerCase()]))

// Adds a value unless it is blank or already listed (ignoring case).
export function addValue(values, raw) {
  const value = String(raw || '').trim().slice(0, 40)
  if (!value || values.some((existing) => existing.toLowerCase() === value.toLowerCase())) return values
  return [...values, value]
}

// Every combination of the chosen values, in the order the admin entered them.
export function combinations(types) {
  const usable = types.map((type) => ({ name: type.name.trim(), values: type.values })).filter((type) => type.name && type.values.length)
  if (!usable.length) return []
  return usable.reduce((combos, type) => combos.flatMap((options) => type.values.map((value) => ({ ...options, [type.name]: value }))), [{}])
}

export function skuFor(prefix, options) {
  const part = (text) => String(text).toUpperCase().replace(/[^A-Z0-9]+/g, '')
  return [part(prefix) || 'SKU', ...Object.values(options).map(part).filter(Boolean)].join('-').slice(0, 40)
}

// Rebuilds the grid when variant types change, keeping whatever the admin already typed
// for combinations that still exist.
export function buildRows(types, previousRows, defaults = {}) {
  const previous = new Map(previousRows.map((row) => [row.key, row]))
  return combinations(types).map((options) => {
    const key = comboKey(options)
    const old = previous.get(key)
    if (old) return { ...old, options, sku: old.skuEdited ? old.sku : skuFor(defaults.skuPrefix, options) }
    return { key, options, sku: skuFor(defaults.skuPrefix, options), skuEdited: false, price: defaults.price ?? '', mrp: defaults.mrp ?? '', stock: defaults.stock ?? '', image: null, included: true }
  })
}

// Attribute names and their values as shoppers should see them, e.g. [['Size', ['S', 'M']], ['Colour', ['Red']]].
export function attributeValues(variants) {
  const attributes = new Map()
  variants.forEach((variant) => Object.entries(variant.variant_options || {}).forEach(([name, value]) => {
    if (!attributes.has(name)) attributes.set(name, [])
    if (!attributes.get(name).includes(value)) attributes.get(name).push(value)
  }))
  return [...attributes.entries()]
}

// The variant to open when a shopper picks `value` for `attribute`: the exact match for their
// other current choices if one is in stock, otherwise the closest available one.
export function pickVariant(variants, current, attribute, value) {
  const wanted = { ...(current?.variant_options || {}), [attribute]: value }
  const candidates = variants.filter((variant) => variant.variant_options?.[attribute] === value)
  const score = (variant) => Object.entries(wanted).filter(([name, option]) => variant.variant_options?.[name] === option).length
  return candidates.reduce((best, variant) => (!best || score(variant) > score(best) ? variant : best), null)
}

// "Cotton T-shirt – M / Red" -> "Cotton T-shirt", for a card that stands for the whole group.
// Names that don't end in the variant's own options (older pack-size groups) are kept as they are.
export function groupName(product) {
  const values = Object.values(product?.variant_options || {})
  const suffix = ` – ${values.join(' / ')}`
  return values.length && product.name.endsWith(suffix) && product.name.length > suffix.length ? product.name.slice(0, -suffix.length) : product.name
}

const SUMMARY_WORDS = { size: 'sizes', colour: 'colours', color: 'colors', flavour: 'flavours', flavor: 'flavors', weight: 'pack sizes', volume: 'pack sizes', 'pack of': 'pack sizes', quantity: 'pack sizes' }

// "4 flavours", "3 pack sizes" or "6 options · Size, Colour" for a card that stands for a variant group.
export function variantSummaryText(summary) {
  if (!summary?.count) return ''
  const attributes = summary.attributes || []
  if (!attributes.length) return `${summary.count} pack sizes`
  if (attributes.length === 1) return `${summary.count} ${SUMMARY_WORDS[attributes[0].toLowerCase()] || 'options'}`
  return `${summary.count} options · ${attributes.join(', ')}`
}
