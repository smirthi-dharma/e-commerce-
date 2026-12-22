import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { useAuth } from '../context/AuthContext'
import Products from './Products'

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }))

function renderCatalogue(query, auth = { ready: true, user: null }) {
  useAuth.mockReturnValue(auth)
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/products${query}`]}>
      <Routes>
        <Route element={<Outlet context={{}} />}>
          <Route path="/products" element={<Products />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

describe('Buy again in the catalogue', () => {
  it('offers guests sign-in instead of reporting an empty search', () => {
    const html = renderCatalogue('?collection=buy-again&search=rice')
    expect(html).toContain('Sign in to buy again')
    expect(html).toContain('href="/login"')
    expect(html).not.toContain('Finding your favourites')
    expect(html).not.toContain('No matches')
  })

  it('waits for the account check before prompting', () => {
    const html = renderCatalogue('?collection=buy-again', { ready: false, user: null })
    expect(html).toContain('Loading your account')
    expect(html).not.toContain('href="/login"')
  })

  it('loads previous purchases for signed-in customers', () => {
    const html = renderCatalogue('?collection=buy-again', { ready: true, user: { id: 1 } })
    expect(html).toContain('Finding your favourites')
    expect(html).not.toContain('href="/login"')
  })

  it.each(['', '?collection=deals', '?collection=fast-moving'])('keeps %s open to guests', query => {
    const html = renderCatalogue(query)
    expect(html).toContain('Finding your favourites')
    expect(html).not.toContain('href="/login"')
  })
})
