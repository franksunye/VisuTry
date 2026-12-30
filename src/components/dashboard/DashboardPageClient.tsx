'use client'

import { balanceCopy } from '@/components/dashboard/balanceCopy'

import { accountCopy } from './accountCopy'

import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Camera, Coins, CreditCard, Glasses } from 'lucide-react'
import { RecentFaceAnalyses } from './RecentFaceAnalyses'
import { PaymentSuccessHandler } from './PaymentSuccessHandler'
import { localizedPath } from '@/lib/localized-path'
import { analytics } from '@/lib/analytics'
import { QUOTA_CONFIG } from '@/config/pricing'
import type { FaceAnalysisTaskResponse } from '@/types/face-analysis'
import {
  AccountShell, Action, RequestStatus, Row, Tile, displayDate, itemName,
  useAccountData, useAccountQuota, useAccountUser, type HistoryPage,
} from './AccountUI'
import styles from './Account.module.css'

export function DashboardPageClient({ locale }: { locale: string }) {
  const t = accountCopy(locale)
  const b = balanceCopy(locale)
  const user = useAccountUser(locale)
  const quota = useAccountQuota(user?.id)
  const history = useAccountData<HistoryPage>(user?.id, '/api/try-on/history?page=1&limit=6')
  const analyses = useAccountData<{ tasks: FaceAnalysisTaskResponse[] }>(
    user?.id, '/api/face-analysis/history?page=1&limit=6',
  )
  if (!user?.id) return <div className="min-h-screen"><RequestStatus locale={locale} /></div>

  const link = (path: string) => localizedPath(locale, path)
  const firstName = user.name?.trim().split(/\s+/)[0]
  const { isPremiumActive, creditsPurchased, creditsRemaining, balance, limit } = quota
  const plan = isPremiumActive ? `Standard · ${quota.isYearlySubscription ? b.year : b.month}` : b.free
  const ends = user.premiumExpiresAt ? ` · ${locale === 'en' ? 'Ends' : b.expires} ${displayDate(user.premiumExpiresAt, locale)}` : ''
  const trial = locale !== 'en' ? `${b.trial} · ${quota.subscriptionRemaining ? b.available : b.tried}` : quota.subscriptionRemaining ? 'Free trial available' : 'Free trial used'
  const creditDetails = locale !== 'en' ? `${b.credits} · ${creditsRemaining} / ${creditsPurchased}` : `${creditsRemaining} of ${creditsPurchased} credits left`
  const details = isPremiumActive
    ? `${locale === 'en' ? `${quota.premiumUsageCount} of ${limit} used` : `${b.used} · ${quota.premiumUsageCount} / ${limit}`}${ends}${creditsPurchased ? ' · ' + creditDetails : ''}`
    : creditsPurchased ? `${creditDetails} · ${trial}`
    : locale === 'en' && quota.subscriptionRemaining ? 'One trial for analysis or try-on' : trial
  const total = history.data?.counts?.total ?? history.data?.pagination.total
  // A legacy response without aggregates is only countable if the entire history was returned.
  const completed = history.data?.counts?.completed ?? (history.data?.tasks.length === total
    ? history.data?.tasks.filter(task => task.status.toLowerCase() === 'completed').length : undefined)
  const viewPayments = () => analytics.trackViewPaymentHistory(quota.userType, true)

  return (
    <AccountShell locale={locale} current="/dashboard"
      title={firstName ? <>{t.hello}, <i>{firstName}.</i></> : locale === 'en' ? <>Welcome <i>back.</i></> : t.welcome}
      action={<Action href={link('/try-on')}>{t.start}</Action>}>
      <PaymentSuccessHandler onBalanceReady={balance.replace} />
      <div className={styles.tiles}>
        {balance.data === undefined ? <RequestStatus locale={locale} /> : (
          <Tile label={plan + (creditsPurchased ? ` · ${locale === 'en' ? 'Credit pack' : b.credits}` : '')}
            value={locale === 'en' ? `${quota.totalRemaining} left` : `${b.remaining} · ${quota.totalRemaining}`} text={details}>
            {balance.data === null && <button onClick={balance.retry}>{b.refresh}</button>}
            {!isPremiumActive && !quota.totalRemaining ? (
              <Link href={link('/pricing')} onClick={() => analytics.trackUpgradeClick('subscription_card', 'free', quota.totalRemaining, true)}>
                {locale === 'en' ? 'See plans' : b.plans} <ArrowUpRight size={16} aria-hidden />
              </Link>
            ) : (
              <Link href={link('/payments')} onClick={viewPayments}>
                {isPremiumActive ? b.manage : locale === 'en' ? 'View payments' : t.payments} <ArrowUpRight size={16} aria-hidden />
              </Link>
            )}
          </Tile>
        )}
        <Tile label={b.total} value={total ?? '—'} text={b.across} />
        <Tile label={t.status('completed')} value={completed ?? '—'} text={b.previews} />
      </div>

      <div className={styles.pair}>
        {analyses.data ? <RecentFaceAnalyses locale={locale} analyses={analyses.data.tasks} />
          : <RequestStatus locale={locale} failed={analyses.data === null} retry={analyses.retry} />}
        <section className={styles.section}>
          <div className={styles.heading}>
            <h2>{t.recent}</h2>
            <Link className={styles.link} href={link('/dashboard/history')}>{t.viewAll} <ArrowRight size={18} aria-hidden /></Link>
          </div>
          {!history.data ? <RequestStatus locale={locale} failed={history.data === null} retry={history.retry} />
            : !history.data.tasks.length ? (
              <div className={styles.blank}>
                <h3>{t.empty}</h3><p>{t.tip}</p>
                <Action href={link('/try-on/glasses')}>{t.tryGlasses}</Action>
              </div>
            ) : history.data.tasks.map(task => (
              <Row key={task.id} title={locale !== 'en' ? itemName(task, locale) : `Your ${itemName(task).toLowerCase()}`}
                href={link(task.status.toLowerCase() === 'completed' && task.resultImageUrl
                  ? `/share/${task.id}` : '/dashboard/history')}
                photo={task.resultImageUrl || task.userImageUrl}
                caption={`${t.status(task.status)} · ${displayDate(task.createdAt, locale, false)}`} />
            ))}
        </section>
      </div>

      <section className={styles.section}>
        <div className={styles.heading}><h2>{t.quick}</h2></div>
        <Row href={link('/payments')} title={t.paymentHistory} caption={locale === 'en' ? 'Check orders and balances' : b.transactions}
          icon={<CreditCard aria-hidden />} onClick={viewPayments} />
        <Row href={link('/pricing')} title={locale !== 'en' ? b.plans : isPremiumActive ? 'Plans and pricing' : 'Upgrade to Standard'}
          caption={locale !== 'en' ? `${b.month} · ${QUOTA_CONFIG.MONTHLY_SUBSCRIPTION} / ${b.year} · ${QUOTA_CONFIG.YEARLY_SUBSCRIPTION.toLocaleString(locale)}` : `${QUOTA_CONFIG.MONTHLY_SUBSCRIPTION} per month or ${QUOTA_CONFIG.YEARLY_SUBSCRIPTION.toLocaleString(locale)} per year`}
          icon={<Coins aria-hidden />} onClick={() => analytics.trackUpgradeClick('quick_actions', quota.userType, user.remainingTrials, false)} />
        <Row href={link('/try-on/glasses/compare')} title={t.compare} caption={b.four}
          icon={<Glasses aria-hidden />} />
        <div className={styles.tip}>
          <Camera aria-hidden /><div><b>{b.tip}</b><p>{b.photo}</p></div>
        </div>
      </section>
    </AccountShell>
  )
}
