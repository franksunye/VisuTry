import { act, render, screen } from '@testing-library/react'
import SuccessPage from '@/app/[locale]/(consumer-app)/success/page'
import CancelPage from '@/app/[locale]/(consumer-app)/cancel/page'
import { returnCopy } from '@/components/payments/returnCopy'
import { appendMerchantContinuation, createMerchantContinuation } from '@/lib/commerce-handoff/merchant-continuation'

let mockLocale = 'fr'
let mockSearch = new URLSearchParams()
const mockRouter = { push: jest.fn() }
const mockSession = { user: { creditsPurchased: 2, creditsUsed: 1 } }
const mockUpdate = jest.fn()
let mockSignedIn = true

jest.mock('next/navigation', () => ({
  useParams: () => ({ locale: mockLocale }),
  useSearchParams: () => mockSearch,
  useRouter: () => mockRouter,
}))
jest.mock('next-auth/react', () => ({
  useSession: () => ({
    data: mockSignedIn ? mockSession : null,
    status: mockSignedIn ? 'authenticated' : 'unauthenticated',
    update: mockUpdate,
  }),
}))

const originalFetch = global.fetch
beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  mockLocale = 'fr'
  mockSignedIn = true
  mockSearch = new URLSearchParams('session_id=synthetic-test')
  mockUpdate.mockResolvedValue(undefined)
  global.fetch = jest.fn()
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
})
afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
  jest.restoreAllMocks()
  global.fetch = originalFetch
})

const tick = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms) })
const balance = (creditsPurchased: number) => ({
  json: async () => ({ success: true, data: { creditsPurchased, creditsUsed: 1 } }),
})

it.each(['en', 'ar', 'de', 'es', 'fr', 'id', 'ja', 'pt', 'ru'])('%s preserves the signed-in cancellation links', locale => {
  mockLocale = locale
  const t = returnCopy(locale)
  render(<CancelPage />)
  expect(screen.getByRole('heading')).toHaveTextContent(t.incomplete)
  expect(screen.getByRole('link', { name: t.pricing })).toHaveAttribute('href', `/${locale}/pricing`)
  expect(screen.getByRole('link', { name: t.tryOn })).toHaveAttribute('href', locale === 'en' ? '/en/try-on/glasses' : `/${locale}/try-on`)
  expect(screen.getByRole('link', { name: t.dashboard })).toHaveAttribute('href', `/${locale}/dashboard`)
  expect(global.fetch).not.toHaveBeenCalled()
})

it('returns a guest to pricing after ten seconds, with a localized home link', async () => {
  mockSignedIn = false
  render(<CancelPage />)
  expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute('href', '/fr')
  for (let i = 0; i < 9; i++) await tick(1000)
  expect(mockRouter.push).not.toHaveBeenCalled()
  await tick(1000)
  expect(mockRouter.push).toHaveBeenCalledWith('/fr/pricing')
})

it('does not treat a session ID or an unchanged balance as confirmation', async () => {
  ;(global.fetch as jest.Mock).mockResolvedValue(balance(2))
  render(<SuccessPage />)
  expect(screen.getByRole('heading')).toHaveTextContent(returnCopy('fr').checking)
  await tick(28000)
  expect(global.fetch).toHaveBeenCalledTimes(15)
  expect(screen.getByRole('heading')).toHaveTextContent(returnCopy('fr').pending)
  expect(screen.getByRole('link', { name: returnCopy('fr').history })).toHaveAttribute('href', '/fr/payments')
  expect(mockRouter.push).not.toHaveBeenCalled()
})

it.each([false, true])('retries, refreshes and follows the original continuation (merchant %s)', async merchant => {
  const context = createMerchantContinuation({ locale: 'fr', merchantSlug: 'sample', experienceType: 'CAMPAIGN', experienceSlug: 'fit' })!
  const destination = appendMerchantContinuation(context.canonicalReturnPath, context)
  if (merchant) mockSearch = new URL(destination, 'https://example.invalid').searchParams
  ;(global.fetch as jest.Mock).mockResolvedValueOnce(balance(2)).mockResolvedValueOnce(balance(5))
  render(<SuccessPage />)
  await tick(2000)
  expect(global.fetch).toHaveBeenCalledTimes(2)
  expect(mockUpdate).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('heading')).toHaveTextContent(returnCopy('fr').success)
  expect(screen.getByRole('link', { name: merchant ? returnCopy('fr').store : returnCopy('fr').tryOn }))
    .toHaveAttribute('href', merchant ? destination : '/fr/try-on')
  await tick(2000)
  for (let i = 0; i < 3; i++) await tick(1000)
  expect(mockRouter.push).toHaveBeenCalledWith(merchant ? destination : '/fr/dashboard?payment=success')
})
