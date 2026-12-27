import { useLanguage, LanguageSwitch } from '../i18n/Language'
import { Link, useOutletContext } from 'react-router-dom'
import { ArrowLeft, WalletCards, Gift, ReceiptText, ShieldCheck, ChevronRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { money } from '../components/StorefrontTools'
import { expiryDate } from '../utils/wallet'

export default function Wallet() {
  const { t } = useLanguage()
  const { user } = useAuth()
  const { wallet, walletError, refreshWallet } = useOutletContext()
  return <section className="wallet-page personal-page">
    <div className="simple-page-title"><Link to="/account" aria-label={t('Back to profile')}><ArrowLeft size={21} /></Link><h1>{t('Wallet')}</h1><LanguageSwitch /></div>
    <div className="wallet-masthead"><span className="wallet-emblem" aria-hidden="true"><WalletCards size={48} strokeWidth={1.5} /></span><small>PANDIYAN STORES</small><h2>{t('Your wallet')}</h2>
      <p>{t('Referral rewards, in one place.')}</p>
      {user ? <div className="wallet-amount"><span>{t('Available wallet balance')}</span><strong>{wallet ? money(wallet.balance) : '—'}</strong>{wallet?.next_expiry && <span>{money(wallet.next_expiry.amount)} {t('expires on')} {expiryDate(wallet.next_expiry.expires_at)}</span>}</div> : <Link className="button primary full" to="/login">{t('Sign in to view your balance')}</Link>}
    </div>
    <div className="wallet-content">
      {user && walletError && <div className="notice error" role="alert"><p>{t(walletError)}</p><button className="button secondary" onClick={refreshWallet}>{t('Try again')}</button></div>}
      {user && !wallet && !walletError && <p role="status">{t('Loading your wallet…')}</p>}
      {user && wallet && <section className="notice"><h2>{t('Pending commissions')}</h2><strong>{money(wallet.pending_commissions || 0)}</strong><p>{t('Not yet available to spend. Reach the purchase minimum before the deadline to unlock these commissions. Previously credited wallet funds remain separate.')}</p>{wallet.pending_next_expiry && <p>{t('Next expiry:')} {new Date(wallet.pending_next_expiry).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} {t('(India time).')}</p>}<Link to="/referrals">{t('View qualification progress')}</Link></section>}
      <div className="wallet-features">
        <article><Gift size={24} /><div><h3>{t('Your earned rewards')}</h3><p>{t('View rewards credited through the store’s referral programme.')}</p></div></article>
        <article><ReceiptText size={24} /><div><h3>{t('A clear record')}</h3><p>{t('Check the amount, date and status of every wallet entry.')}</p></div></article>
        <article><ShieldCheck size={24} /><div><h3>{t('Wallet availability')}</h3><p>{wallet ? `${wallet.spending_enabled ? t('Redeem at checkout on orders of {amount} or more.', { amount: money(wallet.min_order_amount) }) : t('Wallet spending is currently disabled by the store.')}${wallet.expiry_days ? t(' Money expires {days} days after it is added.', { days: wallet.expiry_days }) : ''}` : t('Sign in to check your wallet and its availability.')}</p></div></article>
      </div>
      <Link className="wallet-rewards-link" to="/referrals"><Gift size={21} /><span>{t('Explore referral rewards')}</span><ChevronRight size={18} /></Link>
      <section className="wallet-history"><h2>{t('Transaction history')}</h2>{!user ? <p>{t('Sign in to see your transactions.')}</p> : wallet ? (wallet.transactions.length ? wallet.transactions.map(entry => <article key={entry.id}><div><strong>{entry.description || t('Wallet entry')}</strong><small>{new Date(entry.created_at).toLocaleDateString('en-IN')} · {t(entry.transaction_type === 'expiry' ? 'expired' : entry.status.replaceAll('_', ' '))}</small></div><b className={Number(entry.amount) < 0 ? 'is-debit' : ''}>{Number(entry.amount) > 0 ? '+' : ''}{money(entry.amount)}</b></article>) : <p>{t('No transactions yet. Your credited rewards will appear here.')}</p>) : <p>{t('History will appear once your wallet loads.')}</p>}</section>
    </div>
  </section>
}
