import { fireEvent, render, screen } from '@testing-library/react'
import { GlassesHandoff, GlassesSample } from '@/components/try-on/GlassesSample'

jest.mock('lucide-react', () => ({ ...jest.requireActual('lucide-react'), ArrowLeftRight: () => null }))

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('source=free-face-shape-detector&faceShape=oval&photoHandoff=test&unused=drop'),
}))

it('keeps each prepared look local and restores the selected pair after viewing the original', () => {
  render(<GlassesSample />)
  const portrait = screen.getByRole('img')
  for (const [label, file] of [['Gold', 'wire'], ['Tortoise', 'amber'], ['Rose', 'rose']]) {
    const frame = screen.getByRole('button', { name: label })
    fireEvent.click(frame)
    expect(portrait).toHaveAttribute('src', `/assets/consumer15/${file}.webp`)
    fireEvent.click(screen.getByRole('button', { name: 'Show original' }))
    expect(portrait).toHaveAttribute('src', '/assets/consumer15/self.webp')
    fireEvent.click(screen.getByRole('button', { name: 'Show preview' }))
    expect(frame).toHaveAttribute('aria-pressed', 'true')
    expect(portrait).toHaveAttribute('src', `/assets/consumer15/${file}.webp`)
  }
  expect(screen.getByRole('link', { name: 'Compare frames' })).toHaveAttribute('href', '/en/try-on/glasses/compare')
  expect(screen.getByText(/Each successful preview on your photo uses 1 credit/)).toBeVisible()
})

it('preserves the detector handoff without passing sample picks into sign-in', () => {
  render(<GlassesHandoff />)
  fireEvent.click(screen.getByRole('button', { name: 'Rose' }))
  expect(screen.getByText(/continue with your photo/)).toBeVisible()
  const href = screen.getByRole('link', { name: 'Sign in to try on' }).getAttribute('href')!
  const url = new URL(href, 'http://localhost')
  expect(url.pathname).toBe('/en/auth/signin')
  expect(url.searchParams.get('callbackUrl')).toBe('/en/try-on/glasses?source=free-face-shape-detector&faceShape=oval&photoHandoff=test')
})
