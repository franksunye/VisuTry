import { fireEvent, render, screen } from '@testing-library/react'
import { ShopperImage } from '@/components/store/ShopperImage'
import { StoreMarketingVisual } from '@/components/store/StoreMarketingVisual'

describe('Shopper image recovery', () => {
  it('removes broken marketing art without exposing internal upload instructions', () => {
    const { container } = render(<StoreMarketingVisual src="/store-art.png" alt="Demo" />)
    fireEvent.error(screen.getByRole('img'))
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByTestId('glasses-icon')).toBeInTheDocument()
    expect(container.textContent).toBe('')
  })

  it('keeps a full product view and retries when the catalog changes', () => {
    const { rerender } = render(<ShopperImage src="/frame.jpg" alt="Frame" sizes="50vw" />)
    expect(screen.getByRole('img')).toHaveClass('object-contain')
    fireEvent.error(screen.getByRole('img'))
    expect(screen.queryByRole('img')).toBeNull()
    rerender(<ShopperImage src="/new.jpg" alt="New" sizes="50vw" />)
    expect(screen.getByRole('img', { name: 'New' })).toBeInTheDocument()
  })

  it.each([null, '', '//invalid.example', 'https://10.0.0.1/private'])('does not fetch %s', (src) => {
    const { container } = render(<ShopperImage src={src} alt="Frame" sizes="50vw" />)
    expect(container.querySelector('img')).toBeNull()
  })
})
