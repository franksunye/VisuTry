import { render, screen } from '@testing-library/react'
import { DiscoverPage } from '@/components/discover/DiscoverPage'
import { getDiscoverCopy } from '@/config/discover'
import type { DiscoverContent } from '@/modules/store/application/get-discover-content'

jest.mock('@/components/layout/PublicLink', () => 'a')

function fixture(): DiscoverContent {
  const copy = getDiscoverCopy('en')
  return {
    copy,
    featured: ['first', 'second'].map(slug => ({
      href: '/en/c/' + slug + '/summer',
      merchantName: slug.repeat(40),
      merchantSlug: slug,
      experienceType: 'CAMPAIGN',
      experienceName: 'Summer',
      experienceSlug: 'summer',
      headline: 'Summer',
      description: '',
      referenceData: true,
      heroAssetUrl: '/same.jpg',
      isProductImage: false,
      intentLabel: 'Sun',
      catalogCount: 2,
    })),
    merchants: [],
    learningExample: null,
    demo: { name: 'Demo', href: '/en/store/visutry-demo-optical', description: copy.demo },
  }
}

it('shows a shared photograph once while retaining both links, labels and the reference disclosure', () => {
  const content = fixture()
  const { container } = render(<DiscoverPage content={content} />)
  expect(container.querySelectorAll('#collections img')).toHaveLength(1)
  expect(screen.getAllByText(content.copy.referenceLabel)).toHaveLength(2)
  expect(screen.getByText(content.copy.referenceDisclosure)).toBeVisible()
  for (const item of content.featured) expect(container.querySelector(`a[href="${item.href}"]`)).toBeInTheDocument()
})

it('keeps the first-party demo link without blank lists or dead anchors', () => {
  const content = { ...fixture(), featured: [] }
  const { container } = render(<DiscoverPage content={content} />)
  expect(container.querySelector('a[href="#collections"]')).toBeNull()
  expect(container.querySelector('a[href="#stores"]')).toBeInTheDocument()
  expect(container.querySelector(`a[href="${content.demo.href}"]`)).toBeInTheDocument()
})
