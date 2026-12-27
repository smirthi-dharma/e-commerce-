import { useLanguage } from '../i18n/Language'
import { Link } from 'react-router-dom'
import { expiryDate } from '../utils/wallet'

const rupees = (value) => `₹${Number(value).toFixed(2)}`

// Lets a customer put their referral wallet money towards this order.
export default function WalletRedeem({ wallet, orderTotal, applied, busy, onChange }) {
  const { t } = useLanguage()
  if (!wallet) return null
  const balance = Math.max(0, Number(wallet.balance) || 0)
  const total = Number(orderTotal) || 0
  const minimum = Number(wallet.min_order_amount) || 0
  const redeemable = Math.min(balance, total)
  const heading = <strong>{t('Referral wallet:')} {rupees(balance)}</strong>
  const expiry = wallet.next_expiry && <small>{rupees(wallet.next_expiry.amount)} {t('expires on')} {expiryDate(wallet.next_expiry.expires_at)}.</small>
  if (balance <= 0) return wallet.spending_enabled ? <div className="wallet-redeem"><div>{heading}<small><Link className="text-link" to="/referrals">{t('Invite friends')}</Link> {t('to earn money you can redeem here.')}</small></div></div> : null
  if (!wallet.spending_enabled) return <div className="wallet-redeem"><div>{heading}<small>{t('The store is not accepting wallet payments right now.')}</small>{expiry}</div></div>
  if (total < minimum) return <div className="wallet-redeem"><div role="status">{heading}<small>{t('You can redeem this on orders of {minimum} or more. Add {remaining} more to use it.', { minimum: rupees(minimum), remaining: rupees(minimum - total) })}</small>{expiry}</div></div>
  return <div className={`wallet-redeem${applied ? ' is-applied' : ''}`} role="group" aria-label={t('Referral wallet')}>
    <div role="status">{applied ? <strong>{rupees(redeemable)} {t('redeemed')}</strong> : heading}
      <small>{applied ? (balance > redeemable ? t('{amount} stays in your wallet.', { amount: rupees(balance - redeemable) }) : t('Taken off what you pay on delivery.')) : t('Use your referral earnings on this order.')}</small>{!applied && expiry}</div>
    <button type="button" className={`button ${applied ? 'secondary' : 'primary'}`} disabled={busy} onClick={() => onChange(!applied)}>{applied ? t('Remove') : t('Redeem {amount}', { amount: rupees(redeemable) })}</button>
  </div>
}
