import { fireEvent, render, screen, within } from '@testing-library/react'
import { UserMenu } from '@/components/auth/UserMenu'
import { accountCopy } from '@/components/dashboard/accountCopy'

let mockLocale = 'en'
jest.mock('lucide-react', () => ({
  User: () => null, LogOut: () => null, LayoutDashboard: () => null, ChevronDown: () => null, History: () => null,
  CreditCard: () => null, Coins: () => null, ChevronRight: () => null, X: () => null,
}))
jest.mock('next/navigation', () => ({
  useParams: () => ({ locale: mockLocale }),
  usePathname: () => `/${mockLocale}/dashboard`,
}))
jest.mock('next-auth/react', () => ({ useSession: () => ({ data: { user: { name: 'Sample' } } }) }))
jest.mock('@/hooks/useTestSession', () => ({ useTestSession: () => ({}) }))
jest.mock('@/hooks/useQuota', () => ({ useQuota: () => ({ totalRemaining: 3 }) }))
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

it.each(['ar', 'de', 'es', 'fr', 'id', 'ja', 'pt', 'ru'])('%s keeps shopper menu links within the current language', locale => {
  mockLocale = locale
  const t = accountCopy(locale)
  render(<UserMenu />)
  fireEvent.click(screen.getByRole('button', { name: t.account }))
  const menu = within(screen.getByRole('menu'))
  for (const [label, path] of [[t.dashboard, 'dashboard'], [t.history, 'dashboard/history'], [t.payments, 'payments']]) {
    expect(menu.getByRole('menuitem', { name: label })).toHaveAttribute('href', `/${locale}/${path}`)
  }
  expect(menu.queryByText('Sign Out')).toBeNull()
})

it('keeps the English credit dialog', () => {
  mockLocale = 'en'
  render(<UserMenu />)
  expect(screen.getByRole('button', { name: 'User menu, 3 credits' })).toHaveAttribute('aria-haspopup', 'dialog')
})
