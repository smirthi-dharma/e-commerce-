export const recentSearchesKey = 'pandiyan_searches'
const limit = 5

export function readRecentSearches() {
  try {
    const list = JSON.parse(localStorage.getItem(recentSearchesKey) || '[]')
    return Array.isArray(list) ? list.filter(term => typeof term === 'string' && term.trim()).slice(0, limit) : []
  } catch {
    return []
  }
}

export function rememberSearch(term, recent) {
  const next = [term, ...recent.filter(value => value !== term)].slice(0, limit)
  try { localStorage.setItem(recentSearchesKey, JSON.stringify(next)) } catch { /* Keep session history available. */ }
  return next
}

export function clearRecentSearches() {
  try {
    localStorage.removeItem(recentSearchesKey)
    return true
  } catch {
    return false
  }
}
