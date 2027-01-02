import { fireEvent, render, screen, within } from '@testing-library/react'
import { CompareSample } from '@/components/compare/CompareSample'
import { TOP_PICK_GLASSES_PRESETS } from '@/config/glasses-presets'

it('shows four prepared portraits, restores the original and prices only personal previews', () => {
  const href = '/en/auth/signin?callbackUrl=%2Fen%2Ftry-on%2Fglasses%2Fcompare'
  render(<CompareSample startHref={href} presetCount={TOP_PICK_GLASSES_PRESETS.length} />)
  const board = within(screen.getByRole('group', { name: 'Free sample comparison' }))
  const frames = board.getAllByRole('button', { pressed: true })
  expect(frames).toHaveLength(4)
  const portraits = ['amber', 'noir', 'wire', 'rose']
  expect(screen.getByText('On your photo: 4 credits')).toBeVisible()
  frames.forEach((frame, i) => {
    const photo = within(frame).getByRole('img')
    expect(photo.getAttribute('src')).toBe(`/assets/consumer15/${portraits[i]}.webp`)
    fireEvent.click(frame)
    expect(frame).toHaveAttribute('aria-pressed', 'false')
    expect(photo.getAttribute('src')).toBe('/assets/consumer15/self.webp')
    const count = frames.length - i - 1
    const estimate = count ? `On your photo: ${count} ${count === 1 ? 'credit' : 'credits'}` : 'Select a sample frame'
    expect(screen.getByText(estimate)).toBeVisible()
  })
  fireEvent.click(board.getByRole('button', { name: 'Fine metal' }))
  expect(board.getAllByRole('button', { pressed: true })).toHaveLength(1)
  expect(board.getByAltText(/pale gold/).getAttribute('src')).toContain('wire.webp')
  expect(screen.getByRole('link', { name: 'Compare on my photo' })).toHaveAttribute('href', href)
  expect(screen.getByRole('link', { name: 'View pricing' })).toHaveAttribute('href', '/en/pricing')
})
