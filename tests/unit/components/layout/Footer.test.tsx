import { render, screen } from '@testing-library/react'
import { useParams } from 'next/navigation'
import { locales } from '@/i18n'
import { Footer } from '@/components/layout/Footer'
import { footerNavigation } from '@/components/layout/footer-navigation'

jest.mock('next/navigation', () => ({ useParams: jest.fn() }))
jest.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => <button>Switch</button> }))
jest.mock('lucide-react', () => ({ Glasses: 'i', Mail: 'i', Twitter: 'i', Github: 'i' }))
jest.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key === 'links.blog' ? 'Local blog' : key === 'links.explore' ? '  ' : key,
    { has: (key: string) => ['links.blog', 'links.explore'].includes(key) },
  ),
}))

const paths = ['face-shape-detector', 'face-analysis', 'try-on/glasses', 'try-on/glasses/compare',
  'style-explorer', 'discover', 'blog', 'glasses-for-face-shape', 'faq', 'business', 'business/store',
  'privacy', 'terms', 'refund']

describe('Consumer footer navigation', () => {
  it.each(locales)('keeps every route in %s when compact translations are missing', locale => {
    jest.mocked(useParams).mockReturnValue({ locale })
    const { container } = render(<Footer />)
    const copy = footerNavigation[locale]
    const links = Array.from(container.querySelectorAll('a[href^="/"]'))
    expect(links.map(link => link.getAttribute('href'))).toEqual(paths.map(path => `/${locale}/${path}`))
    expect(links.map(link => link.textContent)).toEqual([
      copy.faceShapeDetectorShort, copy.faceAnalysisShort, copy.virtualTryOnShort, copy.frameCompareShort,
      copy.styleExplorerShort, copy.discoverBrands, 'Local blog', copy.faceShapeGuide, copy.faq,
      copy.forEyewearBusinesses, copy.visutryStore, copy.privacyShort, copy.termsShort, copy.refundsShort,
    ])
    expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual([
      copy.products, copy.explore, copy.businessSection, copy.legal,
    ])
    expect(screen.getByRole('link', { name: copy.email })).toHaveAttribute('href', 'mailto:support@visutry.com')
    expect(screen.getByRole('button', { name: 'Switch' })).toBeVisible()
    if (locale !== 'en') expect(copy.faceShapeDetectorShort).not.toBe(footerNavigation.en.faceShapeDetectorShort)
  })

  it.each<Record<string, string | string[]>>([{}, { locale: 'unknown' }, { locale: ['ar', 'en'] }])('routes unsupported parameters to English', params => {
    jest.mocked(useParams).mockReturnValue(params)
    render(<Footer />)
    expect(screen.getByRole('link', { name: 'Face Analysis' })).toHaveAttribute('href', '/en/face-analysis')
  })
})
