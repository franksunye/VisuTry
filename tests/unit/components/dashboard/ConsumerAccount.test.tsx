import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { PaymentsPageClient } from '@/components/payments/PaymentsPageClient'
import { useQuota } from '@/hooks/useQuota'
import { useAccountData, useAccountQuota } from '@/components/dashboard/AccountUI'
import type { ConsumerBalanceSnapshot } from '@/lib/payment-entitlement'
import { QUOTA_CONFIG } from '@/config/pricing'

jest.mock('@/hooks/useOptionalSession', () => ({
  useOptionalSession: () => ({
    status: 'authenticated',
    data: { user: { id: 'a', isPremiumActive: true, subscriptionType: 'PREMIUM_MONTHLY',
      freeTrialsUsed: 1, premiumUsageCount: 4, creditsPurchased: 0, creditsUsed: 0 } },
  }),
}))
jest.mock('@/lib/analytics', () => ({ getUserType: jest.fn() }))
jest.mock('@/lib/localized-path', () => ({ localizedPath: (locale: string, path: string) => '/' + locale + path }))
jest.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 'a' } } }),
}))
jest.mock('@/components/payments/AutoRefreshWrapper', () => ({
  AutoRefreshWrapper: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('lucide-react', () => ({
  ArrowRight: () => null, ChevronLeft: () => null, ChevronRight: () => null,
  ExternalLink: () => null, Mail: () => null,
}))

const originalFetch = global.fetch
const free: ConsumerBalanceSnapshot = {
  isPremiumActive: false, currentSubscriptionType: null,
  creditsPurchased: 0, creditsUsed: 0, freeTrialsUsed: 0, premiumUsageCount: 0,
}
const ok = (data: unknown) => ({ ok: true, json: async () => ({ success: true, data }) })

afterEach(() => { global.fetch = originalFetch })

describe('Consumer account quota', () => {
  it('uses the premium counter for the label and the balance, regardless of prior trials', () => {
    const { result } = renderHook(() => useQuota())
    expect(result.current.quotaLabelCount).toBe(QUOTA_CONFIG.MONTHLY_SUBSCRIPTION - 4)
    expect(result.current.quotaLabelCount).toBe(result.current.subscriptionRemaining)
    expect(result.current.totalRemaining).toBe(result.current.subscriptionRemaining)
  })

  it('honors a server downgrade, the free trial and separately purchased credits', async () => {
    global.fetch = jest.fn().mockResolvedValue(ok({ ...free, creditsPurchased: 30, creditsUsed: 4 }))
    const { result } = renderHook(() => useAccountQuota('a'))
    await waitFor(() => expect(result.current.balance.data).toBeTruthy())
    expect(result.current.isPremiumActive).toBe(false)
    expect(result.current.subscriptionType).toBeNull()
    expect(result.current.subscriptionRemaining).toBe(QUOTA_CONFIG.FREE_TRIAL)
    expect(result.current.totalRemaining).toBe(26 + QUOTA_CONFIG.FREE_TRIAL)
  })

  it('keeps annual credits separate from the plan limit', () => {
    const { result } = renderHook(() => useQuota({ ...free, isPremiumActive: true,
      currentSubscriptionType: 'PREMIUM_YEARLY', premiumUsageCount: 12, creditsPurchased: 10, creditsUsed: 3 }))
    expect(result.current.quotaLabelCount).toBe(QUOTA_CONFIG.YEARLY_SUBSCRIPTION - 12)
    expect(result.current.totalRemaining).toBe(result.current.quotaLabelCount + 7)
  })

  it('keeps a newly verified checkout balance when the original request finishes late', async () => {
    let finish!: (value: unknown) => void
    global.fetch = jest.fn().mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const { result } = renderHook(() => useAccountQuota('a'))
    const premium = { ...free, isPremiumActive: true, currentSubscriptionType: 'PREMIUM_MONTHLY' }
    act(() => result.current.balance.replace(premium))
    await act(async () => { finish(ok(free)) })
    expect(result.current.balance.data).toEqual(premium)
  })

  it('discards old records immediately on account switches, with retry after a failed read', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce(ok(['private-a']))
      .mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce(ok([]))
    const { result, rerender } = renderHook(owner => useAccountData(owner, '/api/payment/history'),
      { initialProps: 'a' })
    await waitFor(() => expect(result.current.data).toEqual(['private-a']))
    rerender('b')
    expect(result.current.data).toBeUndefined()
    await waitFor(() => expect(result.current.data).toBeNull())
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.data).toEqual([]))
  })
})

it('keeps refunds, support, Stripe controls and historical transactions accessible', async () => {
  const premium = { ...free, isPremiumActive: true, currentSubscriptionType: 'PREMIUM_MONTHLY',
    freeTrialsUsed: 1, premiumUsageCount: 4 }
  const payment = { id: 'p1', amount: 899, currency: 'USD', productType: 'PREMIUM_MONTHLY',
    createdAt: '2026-01-12T00:00:00Z', stripePaymentId: 'pi_123', status: 'REFUNDED' }
  global.fetch = jest.fn().mockImplementation(async (url: string) => {
    if (url === '/api/user/balance') return ok(premium)
    const page = url.endsWith('?page=2') ? 2 : 1
    return { ok: true, json: async () => ({ success: true, pagination: { total: 51, totalPages: 2 },
      data: [page === 1 ? payment : { ...payment, id: 'p2', status: 'COMPLETED', stripePaymentId: 'pi_456' }] }) }
  })
  const scroll = HTMLElement.prototype.scrollIntoView
  HTMLElement.prototype.scrollIntoView = jest.fn()
  try {
    render(<PaymentsPageClient locale="en" />)
    expect(await screen.findByText('86 / 90')).toBeInTheDocument()
    expect(screen.getByText('Monthly quota')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Manage subscription/ })).toBeEnabled()
    expect(screen.getByRole('link', { name: /Contact support/ })).toHaveAttribute('href', 'mailto:support@visutry.com')
    expect(screen.getByText('51 transactions')).toBeInTheDocument()
    expect(screen.getByText(/Refunded/)).toBeInTheDocument()
    expect(screen.getByText(/pi_123/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(await screen.findByText(/pi_456/)).toBeInTheDocument()
    expect(screen.queryByText(/pi_123/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeInTheDocument()
  } finally {
    HTMLElement.prototype.scrollIntoView = scroll
  }
})
