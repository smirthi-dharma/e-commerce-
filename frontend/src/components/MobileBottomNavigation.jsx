import { useLanguage } from '../i18n/Language'
import { House, LayoutGrid, ShoppingBag, UserRound, ClipboardList } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useCart } from '../context/CartContext'

export default function MobileBottomNavigation({ onCart }) {
  const { t } = useLanguage()
  const cart = useCart()
  const { pathname } = useLocation()
  const { count } = cart

  const accountActive = ['/account', '/orders', '/referrals', '/login', '/register', '/blogs'].some((path) => pathname === path || pathname.startsWith(`${path}/`))
  const bagActive = pathname === '/cart' || pathname === '/checkout' || pathname === '/demo-basket'

  return (
    <nav className="mobile-bottom-nav" aria-label={t('Main navigation')}>
      <NavLink to="/" end className={({ isActive }) => `mobile-bottom-item${isActive ? ' is-active' : ''}`}>
        <House size={21} strokeWidth={1.9} />
        <span>{t('Home')}</span>
      </NavLink>
      <NavLink to="/categories" className={({ isActive }) => `mobile-bottom-item${isActive ? ' is-active' : ''}`}>
        <LayoutGrid size={21} strokeWidth={1.9} />
        <span>{t('Categories')}</span>
      </NavLink>
      <button type="button" onClick={onCart} className={`mobile-bottom-item${bagActive ? ' is-active' : ''}`} aria-haspopup="dialog">
        <span className="mobile-bag-icon">
          <ShoppingBag size={21} strokeWidth={1.9} />
          {count > 0 && <span className="mobile-bag-count" aria-label={t('{count} items in bag', { count })}>{count > 99 ? '99+' : count}</span>}
        </span>
        <span>{t('Cart')}</span>
      </button>
      <NavLink to="/orders" className={({ isActive }) => `mobile-bottom-item${isActive ? ' is-active' : ''}`}>
        <ClipboardList size={21} strokeWidth={1.9} />
        <span>{t('Orders')}</span>
      </NavLink>
      <NavLink to="/account" className={() => `mobile-bottom-item${accountActive ? ' is-active' : ''}`}>
        <UserRound size={21} strokeWidth={1.9} />
        <span>{t('Account')}</span>
      </NavLink>
    </nav>
  )
}
