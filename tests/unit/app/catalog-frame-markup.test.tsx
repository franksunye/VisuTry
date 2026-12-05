import { render } from '@testing-library/react'
import CatalogFramePage, { generateMetadata } from '@/app/[locale]/(public)/try/[slug]/page'
import { getFrameById } from '@/data/glasses'

jest.mock('@/data/glasses', () => ({ getFrameById: jest.fn() }))

it.each([null, 0, 12500])('describes a try-on page with a catalog price of %s', async (price) => {
  const frame = {
    id: 'round-frame', name: 'Round frame', description: 'Round acetate <frame>',
    imageUrl: '/frame.jpg', price, brand: 'VisuTry', model: 'Round', category: null,
    style: null, material: null, color: null, isActive: true, createdAt: new Date(),
    updatedAt: new Date(), categories: [], faceShapes: [],
  }
  jest.mocked(getFrameById).mockResolvedValue(frame)
  const params = { locale: 'en', slug: frame.id }
  const metadata = await generateMetadata({ params })
  const { container, queryByText } = render(await CatalogFramePage({ params }))
  const markup = container.querySelector('script[type="application/ld+json"]')!.textContent!
  expect(JSON.parse(markup)).toEqual({
    '@context': 'https://schema.org', '@type': 'WebPage', name: frame.name,
    description: frame.description, image: frame.imageUrl, url: metadata.alternates?.canonical,
  })
  expect(markup).not.toContain('<')
  if (price === null) expect(queryByText('Price:')).toBeNull()
  else expect(queryByText(`$${(price / 100).toFixed(2)}`)).toBeInTheDocument()
})
