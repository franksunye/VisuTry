'use client'

import { accountCopy } from '@/components/dashboard/accountCopy'
import { historyCopy } from '@/components/dashboard/historyCopy'
import { balanceCopy } from '@/components/dashboard/balanceCopy'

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
  const t = accountCopy(locale)
  const b = balanceCopy(locale)
  const h = historyCopy(locale)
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
  if (!user?.id) return <div className="min-h-screen"><RequestStatus locale={locale} /></div>
  const plans = localizedPath(locale, '/pricing')
  const { balance, isPremiumActive, creditsPurchased, creditsRemaining, period, limit } = quota
  const localizedPeriod = quota.isYearlySubscription ? b.year : b.month
  const expiry = user.premiumExpiresAt ? ` · ${b.expires} ${displayDate(user.premiumExpiresAt, locale)}` : ''
  return (
    <AutoRefreshWrapper>
      <AccountShell locale={locale} current="/payments" title={locale === 'en' ? <>Payments<i>.</i></> : t.payments}
        action={isPremiumActive ? <ManageSubscriptionButton className={styles.action} />
          : <Action href={plans}>{b.plans}</Action>}>
        {balance.data === undefined ? <div className={styles.paymentSummary}><RequestStatus locale={locale} /></div> : (
          <div className={styles.tiles}>
            <Tile label={b.membership} value={isPremiumActive ? 'Standard' : b.free}
              text={isPremiumActive ? localizedPeriod + expiry : b.noPayment} />
            <Tile label={b.credits} value={creditsPurchased ? `${creditsRemaining} / ${creditsPurchased}` : '0'}
              text={b.permanent} />
            <Tile label={isPremiumActive ? (locale === 'en' ? `${period} quota` : `${b.credits} · ${localizedPeriod}`) : b.trial}
              value={`${quota.subscriptionRemaining} / ${limit}`}
              text={isPremiumActive ? locale !== 'en' ? `${b.used} · ${quota.premiumUsageCount}` : `${quota.premiumUsageCount} used this ${quota.isYearlySubscription ? 'year' : 'month'}`
                : quota.subscriptionRemaining ? b.available : b.tried} />
          </div>
        )}
        {balance.data === null && <button className={styles.link} onClick={balance.retry}>{b.refresh}</button>}
        {isPremiumActive && (
          <div className={styles.tip}>
            <ExternalLink aria-hidden />
            <div><b>{b.stripe}</b><p>{b.portal}</p></div>
          </div>
        )}
        <section ref={transactions} className={styles.section}>
          <div className={styles.heading}>
            <h2>{b.transactions}</h2>
            {count !== undefined && count > 0 && <p>{count} {locale === 'en' && (count === 1 ? 'transaction' : 'transactions')}</p>}
          </div>
          {!data ? <RequestStatus locale={locale} failed={data === null} retry={retry} /> : !data.length ? (
            <div className={styles.blank}>
              <h3>{b.empty}</h3>
              <p>{b.first}</p>
              <Action href={plans}>{locale === 'en' ? 'See plans' : b.plans}</Action>
            </div>
          ) : data.map(payment => <Transaction key={payment.id} payment={payment} locale={locale} />)}
          {pagination && pagination.totalPages > 1 && (
            <nav className={styles.pages} aria-label={locale === 'en' ? 'Payment pages' : t.payments}>
              {page > 1 && <button aria-label={h.previous} onClick={() => goToPage(page - 1)}><ChevronLeft /></button>}
              <span>{locale === 'en' ? `Page ${page} of ${pagination.totalPages}` : `${page} / ${pagination.totalPages}`}</span>
              {page < pagination.totalPages && <button aria-label={h.next} onClick={() => goToPage(page + 1)}><ChevronRight /></button>}
            </nav>
          )}
        </section>
        <section className={styles.section}>
          <div className={styles.heading}><h2>{b.help}</h2></div>
          <Row href="mailto:support@visutry.com" icon={<Mail aria-hidden />} title={b.contact} caption={b.questions} />
          <Link className={styles.link} href={plans}>{locale === 'en' ? 'View pricing plans' : b.plans} <ArrowRight size={18} aria-hidden /></Link>
        </section>
      </AccountShell>
    </AutoRefreshWrapper>
  )
}
