'use client'

import { useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Mail } from 'lucide-react'
import Link from 'next/link'
import { AutoRefreshWrapper } from './AutoRefreshWrapper'
import { ManageSubscriptionButton } from './ManageSubscriptionButton'
import { localizedPath } from '@/lib/localized-path'
import { PRODUCT_METADATA, type ProductType } from '@/config/pricing'
import {
  AccountShell, Action, Row, RequestStatus, Tile, displayDate,
  useAccountData, useAccountQuota, useAccountUser,
} from '@/components/dashboard/AccountUI'
import styles from '@/components/dashboard/Account.module.css'

interface Payment {
  id: string
  productType: string
  description: string | null
  createdAt: string
  stripePaymentId: string | null
  amount: number
  currency: string
  status: string
}

function Transaction({ payment, locale }: { payment: Payment; locale: string }) {
  const currency = payment.currency.toUpperCase()
  const status = payment.status.charAt(0).toUpperCase() + payment.status.slice(1).toLowerCase()
  const product = PRODUCT_METADATA[payment.productType as ProductType]
  const name = product && payment.productType.startsWith('CREDITS_PACK')
    ? `${product.quota} credits` : product?.name ?? payment.productType
  const date = new Date(payment.createdAt)
  return (
    <article className={styles.blank}>
      <div className={styles.heading}>
        <h3>{name}</h3>
        <h3>{currency === 'USD' && '$'}{(payment.amount / 100).toFixed(2)}</h3>
      </div>
      {payment.description && payment.description !== name && <p>{payment.description}</p>}
      <p>{status}　·　{currency}</p>
      <p>
        {displayDate(date, locale)}　·　{date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}
        {payment.stripePaymentId && <>　·　ID {payment.stripePaymentId}</>}
      </p>
    </article>
  )
}

export function PaymentsPageClient({ locale }: { locale: string }) {
  const user = useAccountUser(locale)
  const quota = useAccountQuota(user?.id)
  const [page, setPage] = useState(1)
  const transactions = useRef<HTMLElement>(null)
  const { data, retry, pagination } = useAccountData<Payment[]>(user?.id,
    page === 1 ? '/api/payment/history' : `/api/payment/history?page=${page}`)
  const count = pagination?.total ?? data?.length
  const goToPage = (target: number) => {
    setPage(target)
    transactions.current?.scrollIntoView({ block: 'start' })
  }
  if (!user?.id) return <RequestStatus />
  const plans = localizedPath(locale, '/pricing')
  const { balance, isPremiumActive, creditsPurchased, creditsRemaining, period, limit } = quota
  const expiry = user.premiumExpiresAt ? ` · Expires ${displayDate(user.premiumExpiresAt, locale)}` : ''
  return (
    <AutoRefreshWrapper>
      <AccountShell locale={locale} current="/payments" title={<>Payments<i>.</i></>}
        action={isPremiumActive ? <ManageSubscriptionButton className={styles.action} />
          : <Action href={plans}>View plans</Action>}>
        {balance.data === undefined ? <RequestStatus /> : (
          <div className={styles.tiles}>
            <Tile label="Membership" value={isPremiumActive ? 'Standard' : 'Free plan'}
              text={isPremiumActive ? period + expiry : 'No recurring payment'} />
            <Tile label="Credits" value={creditsPurchased ? `${creditsRemaining} / ${creditsPurchased}` : '0'}
              text="Purchased credits never expire" />
            <Tile label={isPremiumActive ? `${period} quota` : 'Free trial'}
              value={`${quota.subscriptionRemaining} / ${limit}`}
              text={isPremiumActive ? `${quota.premiumUsageCount} used this ${quota.isYearlySubscription ? 'year' : 'month'}`
                : quota.subscriptionRemaining ? 'Ready to use' : 'Trial used'} />
          </div>
        )}
        {balance.data === null && <button className={styles.link} onClick={balance.retry}>Showing last known balance · Refresh</button>}
        {isPremiumActive && (
          <div className={styles.tip}>
            <ExternalLink aria-hidden />
            <div><b>Manage in Stripe</b><p>Update your payment method or cancel your plan in the billing portal.</p></div>
          </div>
        )}
        <section ref={transactions} className={styles.section}>
          <div className={styles.heading}>
            <h2>Transaction history</h2>
            {count !== undefined && count > 0 && <p>{count} {count === 1 ? 'transaction' : 'transactions'}</p>}
          </div>
          {!data ? <RequestStatus failed={data === null} retry={retry} /> : !data.length ? (
            <div className={styles.blank}>
              <h3>No payments yet.</h3>
              <p>Your first payment will appear here.</p>
              <Action href={plans}>See plans</Action>
            </div>
          ) : data.map(payment => <Transaction key={payment.id} payment={payment} locale={locale} />)}
          {pagination && pagination.totalPages > 1 && (
            <nav className={styles.pages} aria-label="Payment pages">
              {page > 1 && <button aria-label="Previous page" onClick={() => goToPage(page - 1)}><ChevronLeft /></button>}
              <span>Page {page} of {pagination.totalPages}</span>
              {page < pagination.totalPages && <button aria-label="Next page" onClick={() => goToPage(page + 1)}><ChevronRight /></button>}
            </nav>
          )}
        </section>
        <section className={styles.section}>
          <div className={styles.heading}><h2>Need help?</h2></div>
          <Row href="mailto:support@visutry.com" icon={<Mail aria-hidden />} title="Contact support" caption="Questions about billing or a payment" />
          <Link className={styles.link} href={plans}>View pricing plans <ArrowRight size={18} aria-hidden /></Link>
        </section>
      </AccountShell>
    </AutoRefreshWrapper>
  )
}
