import { useLanguage } from '../i18n/Language'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import CategoryVisual from '../components/CategoryVisual'
import { ErrorState } from '../components/Shared'

export default function Categories() {
  const { t } = useLanguage()
  const { categories = [], categoryError, refreshCategories } = useOutletContext()
  return <section className="quick-directory wrap"><span className="section-kicker">{t('FIND YOUR EVERYDAY FAVOURITES')}</span><h1>{t('Aisles of good things.')}</h1><p>{t('From kitchen staples to little everyday luxuries.')}</p>{categoryError && <><ErrorState message={categoryError} /><button className="button secondary" onClick={refreshCategories}>{t('Try again')}</button></>}<nav className="directory-categories" aria-label={t('Shop categories')}><Link to="/products"><span className="category-visual category-all"><ShoppingBag size={30} /></span><strong>{t('All products')}</strong><ArrowRight size={18} /></Link>{categories.map(category => <Link key={category.id} to={`/products?category=${category.id}`}><CategoryVisual name={category.name} imageUrl={category.image_url} /><strong>{category.name}</strong><ArrowRight size={18} /></Link>)}</nav></section>
}
