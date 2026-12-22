import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import { Login, Register } from './AuthPages'

function renderPage(Page, url) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <AuthProvider><Page /></AuthProvider>
    </MemoryRouter>
  )
}

describe('links between sign-in and registration', () => {
  it.each([
    ['?ref=ABC123', '?ref=ABC123'],
    ['?reseller=SHOP1', '?reseller=SHOP1'],
    ['?ref=ABC123&reseller=SHOP1&other=ignored', '?ref=ABC123&amp;reseller=SHOP1'],
    ['?ref=A%26B&reseller=', '?ref=A%26B'],
    ['?ref=%20&other=ignored', ''],
    ['', ''],
  ])('carries only nonempty referral and reseller codes for "%s"', (query, expected) => {
    expect(renderPage(Register, `/register${query}`)).toContain(`href="/login${expected}"`)
    expect(renderPage(Login, `/login${query}`)).toContain(`href="/register${expected}"`)
  })
})
