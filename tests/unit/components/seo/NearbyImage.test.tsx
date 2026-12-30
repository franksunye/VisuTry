import { act, render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NearbyImage } from '@/components/seo/NearbyImage'

const example = (
  <NearbyImage ratio="4 / 3">
    <picture>
      <source media="(max-width: 639px)" srcSet="/mobile.webp" />
      <img loading="lazy" width={400} height={300} src="/example.webp" alt="Frame comparison" />
    </picture>
  </NearbyImage>
)

it('retains crawlable sources, alt text and reserved dimensions before hydration', () => {
  const html = renderToStaticMarkup(example)
  expect(html).toContain('/mobile.webp')
  expect(html).toContain('src="/example.webp"')
  expect(html).toContain('alt="Frame comparison"')
  expect(html).toContain('aspect-ratio:4 / 3')
})

it('reveals the original image once and disconnects on unmount', () => {
  const original = window.IntersectionObserver
  const disconnect = jest.fn()
  let notify!: (entries: { isIntersecting: boolean }[]) => void
  try {
    window.IntersectionObserver = jest.fn(callback => {
      notify = callback
      return { observe: jest.fn(), disconnect }
    }) as unknown as typeof IntersectionObserver
    const { container, unmount } = render(example)
    const image = container.querySelector('img')
    act(() => notify([{ isIntersecting: false }]))
    expect(container.firstChild).toHaveAttribute('data-phase', 'observing')
    act(() => notify([{ isIntersecting: true }]))
    expect(container.firstChild).toHaveAttribute('data-phase', 'ready')
    expect(container.querySelector('img')).toBe(image)
    expect(disconnect).toHaveBeenCalledTimes(1)
    unmount()
    expect(disconnect).toHaveBeenCalledTimes(2)
  } finally {
    window.IntersectionObserver = original
  }
})
