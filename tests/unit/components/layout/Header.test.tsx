import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { Header } from '@/components/layout/Header'

jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: { user: { id: 'user-1' } }, status: 'authenticated' }),
}))

jest.mock('next/navigation', () => ({
  usePathname: () => '/en/dashboard',
  useParams: () => ({ locale: 'en' }),
}))

jest.mock('next-intl', () => ({
  useTranslations: (namespace: string) => {
    const labels: Record<string, string> = {
      'nav.detectorShort': 'Detector',
      'nav.advisorShort': 'Advisor',
      'nav.tryOnShort': 'Try On',
      'nav.explorerShort': 'Explorer',
      'nav.compareShort': 'Compare',
      'nav.discover': 'Discover',
      'nav.forBusiness': 'For Business',
      'nav.shopperJourney': 'Shopper journey',
      'nav.businessJourney': 'For brands & retailers',
      'nav.faceAnalysis': 'Glasses Advisor',
      'nav.toggleMenu': 'Toggle navigation menu',
      'common.checkFaceShape': 'Check face shape',
    }
    const translate = (key: string) => labels[`${namespace}.${key}`] ?? key
    translate.has = (key: string) => Boolean(labels[`${namespace}.${key}`])
    return translate
  },
}))

jest.mock('@/hooks/useTestSession', () => ({
  useTestSession: () => ({ testSession: null }),
}))
jest.mock('@/components/auth/LoginButton', () => ({ LoginButton: () => null }))
jest.mock('@/components/auth/UserMenu', () => ({ UserMenu: () => <div>User menu</div> }))
jest.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => <div>Language</div> }))

describe('Header decision journey', () => {
  it('sends authenticated primary CTAs to Glasses Advisor while keeping Try On optional', () => {
    render(<Header />)

    const verify = (label: string) => {
      const nav = within(screen.getByRole('navigation', { name: label }))
      expect(nav.getByRole('link', { name: 'Analysis' })).toHaveAttribute('href', '/en/face-analysis')
      expect(nav.getByRole('link', { name: 'Virtual try-on' })).toHaveAttribute('href', '/en/try-on/glasses')
      expect(nav.getByRole('link', { name: 'Face shape' })).toHaveAttribute('href', '/en/face-shape-detector')
      expect(nav.getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/en/pricing')
    }
    verify('Main navigation')
    fireEvent.click(screen.getByRole('button', { name: 'Toggle menu' }))
    verify('Mobile navigation')
    expect(screen.queryAllByRole('link', { name: 'For Business' })).toHaveLength(0)
    expect(screen.queryAllByRole('menuitem', { name: 'For Business' })).toHaveLength(0)
  })
})
