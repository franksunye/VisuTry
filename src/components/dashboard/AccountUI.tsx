'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, ChevronRight, ImageIcon } from 'lucide-react'
import { localizedPath } from '@/lib/localized-path'
import { useQuota } from '@/hooks/useQuota'
import type { ConsumerBalanceSnapshot } from '@/lib/payment-entitlement'
import { getProductQuota, QUOTA_CONFIG, type ProductType } from '@/config/pricing'
import { getTryOnConfig, type TryOnType } from '@/config/try-on-types'
import styles from './Account.module.css'

export interface TryOnRecord {
  id: string
  status: string
  type?: TryOnType
  resultImageUrl?: string | null
  userImageUrl: string
  errorMessage?: string | null
  createdAt: string | Date
}

export interface HistoryPage {
  tasks: TryOnRecord[]
  pagination: { total: number; totalPages: number }
  counts?: { total: number; completed: number; pending: number; processing: number; failed: number }
}

export function itemName(record: TryOnRecord) {
  return getTryOnConfig(record.type ?? 'GLASSES')?.name ?? 'Try-on'
}

export function displayDate(date: string | Date, locale: string, year = true) {
  return new Date(date).toLocaleDateString(locale, {
    month: 'short', day: 'numeric', year: year ? 'numeric' : undefined,
  })
}

export function useAccountUser(locale: string) {
  const { data: session, status } = useSession()
  const router = useRouter()
  useEffect(() => {
    if (status === 'unauthenticated') router.replace(localizedPath(locale, '/auth/signin'))
  }, [status, router, locale])
  return status === 'authenticated' ? session?.user : undefined
}

// Key the result by both owner and request so previous data is never shown
// during an account switch, a page change or a filter transition.
export function useAccountData<T>(userId: string | undefined, url: string) {
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify([userId, url, attempt])
  type Pagination = { total: number; totalPages: number }
  const [result, setResult] = useState<{ key: string; data: T | null; pagination?: Pagination }>()
  const retry = useCallback(() => setAttempt(n => n + 1), [])
  const replace = useCallback((data: T) => setResult({ key, data }), [key])
  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    async function load() {
      let data: T | null = null
      let pagination: Pagination | undefined
      try {
        const res = await fetch(url, { cache: 'no-store', signal: controller.signal })
        if (res.ok) {
          const json = await res.json()
          if (json.success) {
            data = json.data ?? null
            pagination = json.pagination
          }
        }
      } catch {
        // The page offers an inline retry. An aborted read is discarded below.
      }
      if (!controller.signal.aborted) {
        // A verified checkout snapshot can arrive before the initial read.
        setResult(current => current?.key === key ? current : { key, data, pagination })
      }
    }
    void load()
    return () => controller.abort()
  }, [key, userId, url])
  const current = result?.key === key ? result : undefined
  return { data: current?.data, pagination: current?.pagination, retry, replace }
}

export function useAccountQuota(userId?: string) {
  const balance = useAccountData<ConsumerBalanceSnapshot>(userId, '/api/user/balance')
  const quota = useQuota(balance.data)
  const limit = quota.isPremiumActive && quota.subscriptionType
    ? getProductQuota(quota.subscriptionType as ProductType)
    : QUOTA_CONFIG.FREE_TRIAL
  const period = quota.isYearlySubscription ? 'Annual' : 'Monthly'
  return { ...quota, limit, balance, period }
}

const tabs = {
  '/dashboard': 'Dashboard',
  '/dashboard/history': 'Try-on history',
  '/payments': 'Payments',
}

export function AccountShell({ locale, current, title, action, children }: {
  locale: string
  current: keyof typeof tabs
  title: ReactNode
  action: ReactNode
  children: ReactNode
}) {
  return (
    <div className={styles.account}>
      <nav aria-label="My account" className={styles.nav}>
        {Object.entries(tabs).map(([path, label]) => (
          <Link key={path} aria-current={current === path ? 'page' : undefined} href={localizedPath(locale, path)}>
            {label}
          </Link>
        ))}
      </nav>
      <div className={styles.title}><h1>{title}</h1>{action}</div>
      {children}
    </div>
  )
}

export function Action({ href, children }: { href: string; children: ReactNode }) {
  return <Link className={styles.action} href={href}>{children}<ArrowRight size={19} aria-hidden /></Link>
}

export function Tile({ label, value, text, children }: {
  label: string; value: ReactNode; text: ReactNode; children?: ReactNode
}) {
  return (
    <div className={styles.tile}>
      <span>{label}</span><strong>{value}</strong><p>{text}</p>{children}
    </div>
  )
}

export function Row({ href, title, caption, photo, icon, onClick }: {
  href: string; title: string; caption: ReactNode; photo?: string | null; icon?: ReactNode; onClick?: () => void
}) {
  return (
    <Link href={href} className={styles.row} onClick={onClick}>
      {photo ? <Image src={photo} width={60} height={60} alt="" unoptimized /> : icon ?? <ImageIcon aria-hidden />}
      <div><b>{title}</b><p>{caption}</p></div>
      <ChevronRight size={20} aria-hidden />
    </Link>
  )
}

export function RequestStatus({ failed = false, retry }: { failed?: boolean; retry?: () => void }) {
  return (
    <div className={styles.blank} role="status">
      {failed ? <>Couldn’t load your details. <button className={styles.link} onClick={retry}>Try again</button></> : 'Loading…'}
    </div>
  )
}
