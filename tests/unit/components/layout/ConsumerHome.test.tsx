import { fireEvent, render, screen, within } from '@testing-library/react'
import Home from '@/app/[locale]/(public)/page'
import { TOP_PICK_GLASSES_PRESETS } from '@/config/glasses-presets'

jest.mock('lucide-react', () => ({ ...jest.requireActual('lucide-react'), Database: () => null }))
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

it('keeps both entry points and the full editorial shelf, without the legacy home underneath', () => {
  const { container } = render(<Home params={{ locale: 'en' }} />)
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

it('only removes glasses on the selected example and restores both on a second click', () => {
  render(<Home params={{ locale: 'en' }} />)
  const [amber, muse] = screen.getAllByRole('button', { name: /Show original/ })
  fireEvent.click(amber)
  expect(amber).toHaveTextContent('Original')
  fireEvent.click(muse)
  expect(amber).toHaveTextContent('Amber')
  expect(muse).toHaveTextContent('Original')
  fireEvent.click(muse)
  expect(muse).toHaveTextContent('Muse')
})

it('leaves the translated workflow in other locales', () => {
  render(<Home params={{ locale: 'fr' }} />)
  expect(screen.getByText('Legacy analysis preview')).toBeVisible()
  expect(screen.getByText('Legacy carousel')).toBeVisible()
  expect(screen.queryByText('Find your shape')).toBeNull()
})
