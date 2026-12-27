import api from './api'

const path = '/account/shopping-lists/'

export async function listNames(signal) {
  const names = []
  for (let page = 1; ; page++) {
    const { data } = await api.get(path, { params: { summary: 1, page }, signal })
    names.push(...(data.results || data))
    if (!data.next) return names
  }
}

export async function readList(id, signal) {
  const { data } = await api.get(`${path}${id}/`, { signal })
  return data
}

export async function saveList({ id, name, items, updated_at }) {
  const payload = { name: name.trim(), items }
  const { data } = id
    ? await api.patch(`${path}${id}/`, { ...payload, expected_updated_at: updated_at })
    : await api.post(path, payload)
  return data
}

export const deleteList = id => api.delete(`${path}${id}/`)
