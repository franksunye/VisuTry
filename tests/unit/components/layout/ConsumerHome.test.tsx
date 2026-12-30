import { setRequestLocale } from 'next-intl/server'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import Home from '@/app/[locale]/(public)/page'
import { TOP_PICK_GLASSES_PRESETS } from '@/config/glasses-presets'

jest.mock('lucide-react', () => ({ ...jest.requireActual('lucide-react'), Database: () => null }))
jest.mock('next-intl/server', () => ({
  setRequestLocale: jest.fn(),
  getTranslations: async ({ locale }: { locale: string }) => {
    const home = require(`../../../../messages/${locale}.json`).marketing.home
    const translate = (key: string) => key.split('.').reduce((value, field) => value[field], home)
    return Object.assign(translate, { has: (key: string) => Boolean(translate(key)) })
  },
}))
jest.mock('next-intl', () => ({ useTranslations: () => Object.assign((key: string) => key, { has: () => true }) }))
jest.mock('@/components/face-analysis/FaceAnalysisPreviewVisual', () => ({
  FaceAnalysisPreviewVisual: () => <div>Legacy analysis preview</div>,
}))
jest.mock('@/components/marketing/ModelTryOnSlides', () => ({
  ModelTryOnSlides: () => <div>Legacy carousel</div>,
}))
jest.mock('@/components/i18n/RouteMessagesProvider', () => ({
  RouteMessagesProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

it('keeps both entry points and the full editorial shelf, without the legacy home underneath', async () => {
  const { container } = render(await Home({ params: { locale: 'en' } }))
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Try on glasses' })).toHaveAttribute('href', '/en/try-on/glasses')
  expect(screen.getByRole('link', { name: 'Glasses Advisor' })).toHaveAttribute('href', '/en/face-analysis')
  expect(screen.getAllByRole('link', { name: 'Free face check' })[0]).toHaveAttribute('href', '/en/face-shape-detector')
  const shelf = within(screen.getByRole('region', { name: 'Find your shape' }))
  expect(shelf.getAllByRole('button').filter(button => button.hasAttribute('aria-haspopup')).map(button => button.textContent)).toEqual(['Soft square', 'Round', 'Fine metal', 'Cat-eye'])
  fireEvent.click(shelf.getByRole('button', { name: `All ${TOP_PICK_GLASSES_PRESETS.length} styles` }))
  expect(shelf.getAllByRole('listitem').map(item => item.textContent)).toEqual(TOP_PICK_GLASSES_PRESETS.map(p => p.name))
  expect(shelf.getByRole('link', { name: 'Compare frames' })).toHaveAttribute('href', '/en/try-on/glasses/compare')
  fireEvent.click(shelf.getByRole('button', { name: 'Show featured' }))
  expect(shelf.getByRole('button', { name: 'Fine metal' })).toBeVisible()
  expect(screen.queryByText(/Legacy/)).toBeNull()
  expect(container.querySelectorAll('[data-geo-task="home"]')).toHaveLength(1)
  const schema = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!)
  expect(schema.mainEntity).toHaveLength(4)
  schema.mainEntity.forEach((item: { name: string; acceptedAnswer: { text: string } }) => {
    expect(screen.getByText(item.name)).toBeVisible()
    expect(screen.getByText(item.acceptedAnswer.text)).toBeVisible()
  })
})

it('only removes glasses on the selected example and restores both on a second click', async () => {
  render(await Home({ params: { locale: 'en' } }))
  const [amber, muse] = screen.getAllByRole('button', { name: /Show original/ })
  fireEvent.click(amber)
  expect(amber).toHaveTextContent('Original')
  fireEvent.click(muse)
  expect(amber).toHaveTextContent('Amber')
  expect(muse).toHaveTextContent('Original')
  fireEvent.click(muse)
  expect(muse).toHaveTextContent('Muse')
})

it.each(['ar', 'fr', 'ja', 'de', 'es', 'id', 'pt', 'ru'])('renders the %s workflow from its own locale', async locale => {
  render(await Home({ params: { locale } }))
  const home = require(`../../../../messages/${locale}.json`).marketing.home
  expect(setRequestLocale).toHaveBeenLastCalledWith(locale)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(home.heroTitle)
  expect(screen.getByRole('link', { name: home.ctaPrimary })).toHaveAttribute('href', `/${locale}/face-shape-detector`)
  expect(screen.getByRole('link', { name: home.ctaSecondary })).toHaveAttribute('href', `/${locale}/try-on/glasses`)
  expect(screen.getByText(home.journey.understand)).toBeVisible()
  expect(screen.getByText(home.discover.title)).toBeVisible()
  expect(screen.getByText('Legacy analysis preview')).toBeVisible()
  expect(screen.getByText('Legacy carousel')).toBeVisible()
  expect(screen.queryByText('Find your shape')).toBeNull()
})

it('shares the initial hero, switches looks, and loads both comparison photos on approach', async () => {
  const original = window.IntersectionObserver
  const disconnect = jest.fn()
  const observe = jest.fn()
  let notify!: (entries: Partial<IntersectionObserverEntry>[]) => void
  window.IntersectionObserver = jest.fn(callback => {
    notify = callback
    return { observe, disconnect }
  }) as unknown as typeof IntersectionObserver
  try {
    const { container } = render(await Home({ params: { locale: 'en' } }))
    const model = container.querySelector<HTMLElement>('.vt-model')!
    const third = container.querySelector<HTMLElement>('.vt-grid button:last-child span')!
    for (const prop of ['--vt-photo', '--vt-photo-hd', '--vt-photo-mobile', '--vt-photo-mobile-hd']) {
      expect(model.style.getPropertyValue(prop)).toBe('url(/assets/consumer15/hero.webp)')
      expect(third.style.getPropertyValue(prop)).toBe(model.style.getPropertyValue(prop))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Crystal pink cat-eye' }))
    expect(model.style.getPropertyValue('--vt-photo')).toContain('pink.webp')
    const pair = container.querySelector('.vt-duet')
    expect(observe).toHaveBeenCalledWith(pair)
    act(() => notify([{ isIntersecting: false }]))
    expect(pair).toHaveAttribute('data-deferred')
    act(() => notify([{ isIntersecting: true }]))
    expect(pair).not.toHaveAttribute('data-deferred')
    expect(disconnect).toHaveBeenCalled()
  } finally {
    window.IntersectionObserver = original
  }
})
