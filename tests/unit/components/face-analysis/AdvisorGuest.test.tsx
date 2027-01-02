import { fireEvent, render, screen, within } from '@testing-library/react'
import { FaceAnalysisLanding } from '@/components/face-analysis/FaceAnalysisLanding'
import { signIn } from 'next-auth/react'
import { analytics } from '@/lib/analytics'

jest.mock('next/link', () => {
  const NextLink = jest.requireActual('next/link').default
  return {
    __esModule: true,
    default: (props: React.ComponentProps<typeof import('next/link').default>) =>
      <NextLink {...props} data-prefetch={String(props.prefetch)} />,
  }
})
jest.mock('next-intl/server', () => ({
  getTranslations: async (scope: string | { namespace: string }) => {
    const messages = require('../../../../messages/en.json')
    const path = typeof scope === 'string' ? scope : scope.namespace
    return (key: string) => `${path}.${key}`.split('.').reduce((value, name) => value[name], messages)
  },
}))
jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  signIn: jest.fn(),
}))
jest.mock('@/lib/analytics', () => ({ analytics: { trackCustomEvent: jest.fn() } }))
jest.mock('@/hooks/useTestSession', () => ({ useTestSession: () => ({ testSession: null, loading: false }) }))
jest.mock('@/components/marketing/FaceAnalysisLandingSlides', () => ({
  FaceAnalysisLandingSlides: () => <div>Legacy slides</div>,
}))

it('lets a guest inspect synthetic examples without starting analysis or sign-in', async () => {
  render(await FaceAnalysisLanding({ locale: 'en' }))
  const sample = within(screen.getByRole('region', { name: 'Sample report' }))
  expect(screen.queryByText('Legacy slides')).toBeNull()
  expect(sample.getByRole('button', { name: 'Preview', pressed: true })).toBeVisible()
  expect(sample.getAllByRole('figure')).toHaveLength(2)
  expect(sample.getByText(/Personal analysis uses 1 credit/)).toBeVisible()
  fireEvent.click(sample.getByRole('button', { name: 'Full report' }))
  expect(sample.getAllByRole('figure')).toHaveLength(4)
  expect(sample.getAllByRole('heading', { level: 4 })).toHaveLength(4)
  expect(sample.getByText(/Try-ons use separate credits/)).toBeVisible()
  fireEvent.click(sample.getByRole('button', { name: 'Free check' }))
  expect(sample.queryAllByRole('figure')).toHaveLength(0)
  expect(sample.getAllByRole('listitem')).toHaveLength(6)
  expect(sample.getByText(/Free on your device/)).toBeVisible()
  expect(signIn).not.toHaveBeenCalled()
})

it('keeps the original free path, structured questions and sign-in return target', async () => {
  window.history.replaceState({}, '', '/en/face-analysis?source=guest')
  const { container } = render(await FaceAnalysisLanding({ locale: 'en' }))
  expect(screen.getByRole('link', { name: 'Use free face shape detector' })).toHaveAttribute('href', '/en/face-shape-detector')
  expect(container.querySelectorAll('[data-geo-task="advisor"]')).toHaveLength(1)
  const schema = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!)
  expect(schema.mainEntity).toHaveLength(6)
  schema.mainEntity.forEach(({ name }: { name: string }) => expect(screen.getByText(name)).toBeVisible())
  fireEvent.click(screen.getByRole('button', { name: 'Get personalized advice' }))
  expect(analytics.trackCustomEvent).toHaveBeenCalledWith('face_analysis_signin_click', { source: 'face_analysis_landing' })
  expect(signIn).toHaveBeenCalledWith('auth0', { callbackUrl: '/en/face-analysis?source=guest' })
})

it('preserves the localized workflow outside English', async () => {
  render(await FaceAnalysisLanding({ locale: 'fr' }))
  expect(screen.getByText('Legacy slides')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Use free face shape detector' })).toHaveAttribute('href', '/fr/face-shape-detector')
})

it.each(['en', 'fr', 'ar', 'id', 'de', 'es', 'pt', 'ja', 'ru'])(
  'keeps localized Advisor links crawlable without speculative requests in %s',
  async locale => {
    const { container } = render(await FaceAnalysisLanding({ locale }))
    const links = [...container.querySelectorAll('a[data-prefetch]')]
    const targets = new Set(links.map(link => link.getAttribute('href')))
    expect(targets).toEqual(new Set([
      'face-shape-detector', 'glasses-for-face-shape', 'try-on/glasses', 'blog/ai-face-analysis-for-glasses-guide',
      'style/round-face', 'style/square-face', 'style/oval-face', 'style/heart-face',
    ].map(path => `/${locale}/${path}`)))
    expect(links.filter(link => link.getAttribute('data-prefetch') !== 'false')).toHaveLength(0)
  },
)
