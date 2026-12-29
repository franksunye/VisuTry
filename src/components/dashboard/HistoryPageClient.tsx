'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ListFilter } from 'lucide-react'
import { localizedPath } from '@/lib/localized-path'
import { TryOnHistoryList } from './TryOnHistoryList'
import { AccountShell, Action, RequestStatus, useAccountData, useAccountUser, type HistoryPage } from './AccountUI'
import styles from './Account.module.css'

const filters = ['all', 'completed', 'processing', 'pending', 'failed']

export function HistoryPageClient({ locale }: { locale: string }) {
  const user = useAccountUser(locale)
  const params = useSearchParams()
  const requestedPage = Number(params.get('page'))
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const requestedFilter = params.get('status')?.toLowerCase() ?? 'all'
  const filter = filters.includes(requestedFilter) ? requestedFilter : 'all'
  const status = filter === 'all' ? '' : `&status=${filter}`
  const { data, retry } = useAccountData<HistoryPage>(user?.id, `/api/try-on/history?page=${page}&limit=12${status}`)
  const counts = data?.counts
  if (!user?.id) return <RequestStatus />
  return (
    <AccountShell locale={locale} current="/dashboard/history"
      title={<>Try-on <i>history.</i></>}
      action={<Action href={localizedPath(locale, '/try-on')}>New try-on</Action>}>
      <nav className={styles.filters} aria-label="Filter by status">
        {filters.map(value => {
          if (value === 'pending' && filter !== 'pending' && !counts?.pending) return null
          return (
            <Link key={value} aria-current={filter === value ? 'page' : undefined}
              href={localizedPath(locale, `/dashboard/history?status=${value}&page=1`)}>
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </Link>
          )
        })}
      </nav>
      {!data ? <RequestStatus failed={data === null} retry={retry} /> : (
        <>
          {!!data.tasks.length && (
            <p className={styles.note}>
              <ListFilter size={18} aria-hidden />
              {counts
                ? [`${counts.total} total`, `${counts.completed} completed`, `${counts.processing} processing`,
                  counts.pending && `${counts.pending} pending`, `${counts.failed} failed`].filter(Boolean).join('　·　')
                : `${data.pagination.total} ${filter === 'all' ? 'total' : filter}`}
            </p>
          )}
          <TryOnHistoryList key={`${user.id}:${page}:${filter}`} tasks={data.tasks} currentPage={page}
            currentStatus={filter} totalPages={data.pagination.totalPages} onDeleted={retry} />
        </>
      )}
    </AccountShell>
  )
}
