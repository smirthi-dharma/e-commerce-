import { useLanguage } from '../i18n/Language'
import { Check, Copy, Gift, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api, { errorMessage } from '../services/api'
import { ErrorState, Loading } from '../components/Shared'
import { copyText } from '../utils/clipboard'
import { expiryDate } from '../utils/wallet'
import CustomerNetwork from '../components/CustomerNetwork'

export default function Referral() {
  const { t } = useLanguage()
  const { user } = useAuth()
  const [referralCode, setReferralCode] = useState(user?.referral_code || '')
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const [shareMessage, setShareMessage] = useState('')

  useEffect(() => {
    if (!user) return
    api.get('/referrals/me/')
      .then(({ data }) => {
        setDashboard(data)
        setReferralCode(data.referral_code)
      })
      .catch((exception) => setError(errorMessage(exception)))
  }, [user])

  const link = `${window.location.origin}/register?ref=${encodeURIComponent(referralCode)}`
  const copyValue = async (value, label, setCopiedState) => {
    try {
      await copyText(value)
      setCopiedState(true)
      setShareMessage(t('{label} copied.', { label }))
      window.setTimeout(() => { setCopiedState(false); setShareMessage('') }, 1800)
    } catch (exception) {
      setShareMessage(exception.message || t('Could not copy the {label}.', { label: label.toLowerCase() }))
    }
  }
  const copy = () => copyValue(link, t('Referral link'), setCopied)
  const copyCode = () => copyValue(referralCode, t('Referral code'), setCopiedCode)
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: t('Join Pandiyan Stores'), text: t('Use my referral link to join the shop.'), url: link })
        setShareMessage(t('Invite shared.'))
      } else await copy()
    } catch (exception) {
      if (exception.name !== 'AbortError') await copy()
    }
  }

  if (!user) return <section className="wrap section"><div className="empty-state"><Gift size={36} /><h2>{t('Good things are better shared')}</h2><p>{t('Sign in to get your personal invite code and link.')}</p><Link to="/login" className="button primary">{t('Sign in')}</Link></div></section>
  if (error) return <section className="wrap section"><ErrorState message={error} /></section>
  if (!dashboard || !referralCode) return <Loading label={t('Loading your referral progress…')} />

  return <section className="wrap section referral-page">
    <div className="referral-hero">
      <div>
        <span className="eyebrow">{t('PASS ON THE GOODNESS')}</span>
        <h1>{t('Invite your people.')}<br /><em>{t('Shop together.')}</em></h1>
        <p>{t('Share your personal invite code or link with someone new to Pandiyan Stores.')}</p>
        <div className="referral-code-row">
          <span><small>{t('Your referral code')}</small><strong>{referralCode}</strong></span>
          <button type="button" className="button secondary" onClick={copyCode}>{copiedCode ? <Check size={16} /> : <Copy size={16} />} {copiedCode ? t('Copied') : t('Copy code')}</button>
        </div>
        <div className="ref-link"><span>{link}</span><button type="button" onClick={copy} aria-label={t('Copy referral link')}>{copied ? <Check size={18} /> : <Copy size={18} />}</button></div>
        <button className="button primary" type="button" onClick={share}><Share2 size={17} /> {t('Share your invite')}</button>
        {shareMessage && <p className="share-message" role="status">{t(shareMessage)}</p>}
      </div>
      <div className="gift-art" aria-hidden="true">🎁<span>+</span></div>
    </div>
    <section className="referral-network-panel">
      <span className="eyebrow">{t('YOUR QUALIFICATION')}</span>
      <div className="notice"><p>{t('Available wallet balance:')} <strong>{amount(dashboard.wallet_balance)}</strong></p>{dashboard.wallet_spending_enabled && Number(dashboard.wallet_balance) > 0 && <p>{t('Redeem on orders of {amount} or more.', { amount: amount(dashboard.wallet_min_order_amount) })}</p>}{dashboard.wallet_next_expiry && <p>{amount(dashboard.wallet_next_expiry.amount)} {t('expires on')} {expiryDate(dashboard.wallet_next_expiry.expires_at)}.</p>}<p>{t('Pending commissions:')} <strong>{amount(dashboard.pending_commissions || 0)}</strong></p><p>{t('Pending commissions unlock when you meet the purchase minimum before their deadline. Expired pending commissions contribute zero.')}{dashboard.wallet_expiry_days ? t(' Money in your wallet expires {days} days after it is added.', { days: dashboard.wallet_expiry_days }) : ''}</p>{dashboard.pending_next_expiry && <p>{t('Next pending expiry:')} {new Date(dashboard.pending_next_expiry).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} {t('(India time).')}</p>}</div>
      <h2>{dashboard.is_qualified ? t('You are eligible for referral commissions') : t('Build qualification with your own orders')}</h2>
      <p>{t('Qualification period:')} {dashboard.qualification_period === 'calendar_month' ? t('Calendar month') : t('Rolling period')} · {new Date(dashboard.qualification_period_start).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })} – {new Date(new Date(dashboard.qualification_period_end).getTime() - (dashboard.qualification_period === 'calendar_month' ? 1 : 0)).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })} {t('(India time).')}</p>
      <p>{t('Required minimum:')} <strong>{amount(dashboard.qualification_threshold)}</strong> {t('· Qualifying purchases:')} <strong>{amount(dashboard.qualifying_self_purchase_total)}</strong> {t('· Remaining:')} <strong>{amount(dashboard.qualification_remaining)}</strong> {t('· Status:')} <strong>{dashboard.is_qualified ? t('Eligible') : t('Not yet eligible')}</strong></p>
      <p>{t('Only your own orders placed within this period and delivered count. Eligibility is recalculated as purchases leave the period.')}</p>
      <p>{t('Qualifying spend:')} {amount(dashboard.qualifying_self_purchase_total)} {t('of')} {amount(dashboard.qualification_threshold)} {t('in your own delivered purchases. Referral purchases do not count. Cancelled, refunded, and completed-return orders are excluded or adjusted.')}</p>
      <div role="progressbar" aria-label={t('Referral qualification progress')} aria-valuemin="0" aria-valuemax="100" aria-valuenow={dashboard.qualification_progress_percent} className="referral-progress" style={{ height: 8, background: '#e5eee8', borderRadius: 999, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${dashboard.qualification_progress_percent}%`, background: '#176b45' }} /></div>
      <p>{t('Commissions are considered only after a referred order is delivered. COD orders are not rewarded merely for being placed.')}</p>
      <h3>{t('Commission rates')}</h3>
      <p>{t('Commission categories:')} {dashboard.commission_category_scope === 'specific' ? t('Selected categories only') : t('All Categories')}</p>
      <div className="referral-level-summary">{dashboard.commission_rates.map((rule) => <article key={`${rule.level}-${rule.category_id ?? 'all'}`}><span>{rule.category_name ? t('{category} · Level {level}', { category: rule.category_name, level: rule.level }) : t('All Categories · Level {level}', { level: rule.level })}</span><strong>{rule.reward_type === 'percentage' ? `${Number(rule.amount).toFixed(2)}%` : amount(rule.amount)}</strong></article>)}</div>
      <h3>{t('Your network')}</h3>
      <div className="referral-level-summary">{dashboard.network_levels.map(({ level, count }) => <article key={level}><span>{t('Level')} {level}</span><strong>{count} {count === 1 ? 'person' : 'people'}</strong></article>)}</div>
      <CustomerNetwork levels={dashboard.network_levels} />
      <h3>{t('Wallet balance')}</h3>
      <p>{amount(dashboard.wallet_balance)}</p>
      <h3>{t('Eligible rewards and wallet history')}</h3>
      {dashboard.rewards.length > 0 && <div className="service-record-list">{dashboard.rewards.map((reward) => <article className="service-record" key={reward.id}><span>{t('Level')} {reward.level} · {reward.status}{reward.order_number ? ` · ${reward.order_number}` : ''}</span><strong>{amount(reward.amount)}</strong><ul>{(reward.category_breakdown || []).map((rule, index) => <li key={index}>{rule.category_name || t('Welcome reward')} · {rule.reward_type === 'percentage' ? `${rule.configured_amount}%` : amount(rule.configured_amount)} {t('· eligible value')} {amount(rule.eligible_order_amount)}</li>)}</ul></article>)}</div>}
      {dashboard.wallet_transactions.length > 0 ? <div className="service-record-list">{dashboard.wallet_transactions.map((entry) => <article className="service-record" key={entry.id}><span>{entry.description} · {new Date(entry.created_at).toLocaleDateString()}</span><strong>{amount(entry.amount)}</strong></article>)}</div> : <p className="fine-print">{t('No wallet transactions yet.')}</p>}
    </section>
  </section>
}

function amount(value) {
  return `₹${Number(value || 0).toFixed(2)}`
}
