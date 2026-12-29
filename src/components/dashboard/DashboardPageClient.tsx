'use client'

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
  const user = useAccountUser(locale)
  const quota = useAccountQuota(user?.id)
  const history = useAccountData<HistoryPage>(user?.id, '/api/try-on/history?page=1&limit=6')
  const analyses = useAccountData<{ tasks: FaceAnalysisTaskResponse[] }>(
    user?.id, '/api/face-analysis/history?page=1&limit=6',
  )
  if (!user?.id) return <RequestStatus />

  const link = (path: string) => localizedPath(locale, path)
  const firstName = user.name?.trim().split(/\s+/)[0]
  const { isPremiumActive, creditsPurchased, creditsRemaining, balance, limit } = quota
  const plan = isPremiumActive ? `Standard · ${quota.period}` : 'Free plan'
  const ends = user.premiumExpiresAt ? ` · Ends ${displayDate(user.premiumExpiresAt, locale)}` : ''
  const trial = quota.subscriptionRemaining ? 'Free trial available' : 'Free trial used'
  const creditDetails = `${creditsRemaining} of ${creditsPurchased} credits left`
  const details = isPremiumActive
    ? `${quota.premiumUsageCount} of ${limit} used${ends}${creditsPurchased ? ' · ' + creditDetails : ''}`
    : creditsPurchased ? `${creditDetails} · ${trial}`
    : quota.subscriptionRemaining ? 'One trial for analysis or try-on' : trial
  const total = history.data?.counts?.total ?? history.data?.pagination.total
  // A legacy response without aggregates is only countable if the entire history was returned.
  const completed = history.data?.counts?.completed ?? (history.data?.tasks.length === total
    ? history.data?.tasks.filter(task => task.status.toLowerCase() === 'completed').length : undefined)
  const viewPayments = () => analytics.trackViewPaymentHistory(quota.userType, true)

  return (
    <AccountShell locale={locale} current="/dashboard"
      title={firstName ? <>Hello, <i>{firstName}.</i></> : <>Welcome <i>back.</i></>}
      action={<Action href={link('/try-on')}>Start try-on</Action>}>
      <PaymentSuccessHandler onBalanceReady={balance.replace} />
      <div className={styles.tiles}>
        {balance.data === undefined ? <RequestStatus /> : (
          <Tile label={plan + (creditsPurchased ? ' · Credit pack' : '')}
            value={`${quota.totalRemaining} left`} text={details}>
            {balance.data === null && <button onClick={balance.retry}>Showing last known balance · Refresh</button>}
            {!isPremiumActive && !quota.totalRemaining ? (
              <Link href={link('/pricing')} onClick={() => analytics.trackUpgradeClick('subscription_card', 'free', quota.totalRemaining, true)}>
                See plans <ArrowUpRight size={16} aria-hidden />
              </Link>
            ) : (
              <Link href={link('/payments')} onClick={viewPayments}>
                {isPremiumActive ? 'Manage subscription' : 'View payments'} <ArrowUpRight size={16} aria-hidden />
              </Link>
            )}
          </Tile>
        )}
        <Tile label="Total try-ons" value={total ?? '—'} text="Across your account" />
        <Tile label="Completed" value={completed ?? '—'} text="Successful previews" />
      </div>

      <div className={styles.pair}>
        {analyses.data ? <RecentFaceAnalyses locale={locale} analyses={analyses.data.tasks} />
          : <RequestStatus failed={analyses.data === null} retry={analyses.retry} />}
        <section className={styles.section}>
          <div className={styles.heading}>
            <h2>Recent try-ons</h2>
            <Link className={styles.link} href={link('/dashboard/history')}>View all <ArrowRight size={18} aria-hidden /></Link>
          </div>
          {!history.data ? <RequestStatus failed={history.data === null} retry={history.retry} />
            : !history.data.tasks.length ? (
              <div className={styles.blank}>
                <h3>No looks yet.</h3><p>Bring a screenshot of a pair you like.</p>
                <Action href={link('/try-on/glasses')}>Try on glasses</Action>
              </div>
            ) : history.data.tasks.map(task => (
              <Row key={task.id} title={`Your ${itemName(task).toLowerCase()}`}
                href={link(task.status.toLowerCase() === 'completed' && task.resultImageUrl
                  ? `/share/${task.id}` : '/dashboard/history')}
                photo={task.resultImageUrl || task.userImageUrl}
                caption={`${task.status.charAt(0).toUpperCase() + task.status.slice(1).toLowerCase()} · ${displayDate(task.createdAt, locale, false)}`} />
            ))}
        </section>
      </div>

      <section className={styles.section}>
        <div className={styles.heading}><h2>Quick actions</h2></div>
        <Row href={link('/payments')} title="Payment history" caption="Check orders and balances"
          icon={<CreditCard aria-hidden />} onClick={viewPayments} />
        <Row href={link('/pricing')} title={isPremiumActive ? 'Plans and pricing' : 'Upgrade to Standard'}
          caption={`${QUOTA_CONFIG.MONTHLY_SUBSCRIPTION} per month or ${QUOTA_CONFIG.YEARLY_SUBSCRIPTION.toLocaleString(locale)} per year`}
          icon={<Coins aria-hidden />} onClick={() => analytics.trackUpgradeClick('quick_actions', quota.userType, user.remainingTrials, false)} />
        <Row href={link('/try-on/glasses/compare')} title="Compare frames" caption="Choose up to four presets"
          icon={<Glasses aria-hidden />} />
        <div className={styles.tip}>
          <Camera aria-hidden /><div><b>Photo tip</b><p>Use a clear, front-facing photo in natural light.</p></div>
        </div>
      </section>
    </AccountShell>
  )
}
