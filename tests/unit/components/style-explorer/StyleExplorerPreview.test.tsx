import { fireEvent, render, screen, within } from '@testing-library/react'
import { StyleExplorerMarketing } from '@/components/style-explorer/StyleExplorerMarketing'

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
jest.mock('lucide-react', () => ({ ...jest.requireActual('lucide-react'), Cloud: () => null }))

const signInHref = '/en/auth/signin?callbackUrl=%2Fen%2Fstyle-explorer%3Fsource%3Dface-analysis%26taskId%3Dsample'

function showPreview() {
  return render(<StyleExplorerMarketing locale="en" signInHref={signInHref} />)
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

it('compares four prepared frames on one portrait and returns to the selected frame', () => {
  const { container } = showPreview()
  expect(container.innerHTML).not.toContain('/assets/marketing/style-explorer-')
  const preview = within(screen.getByRole('figure'))
  for (const [label, photo] of [['Amber', 'amber'], ['Noir', 'noir'], ['Rose', 'rose'], ['Gold', 'wire']]) {
    click(label)
    expect(preview.getByRole('img')).toHaveAttribute('src', `/assets/consumer15/${photo}.webp`)
    click('Show original')
    expect(preview.getByRole('img')).toHaveAttribute('src', '/assets/consumer15/self.webp')
    click('Show frames')
    expect(preview.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true')
  }
})

it('uses the local catalogue, changes with intent, and refreshes all four frames', () => {
  showPreview()
  const group = within(screen.getByRole('list', { name: 'Recommended frames' }))
  const items = () => group.getAllByRole('listitem').map(li => li.textContent)
  expect(group.getAllByText('Optical')).toHaveLength(4)
  click('Bold weekend')
  expect(group.getByText('Optical')).toBeVisible()
  expect(group.getAllByText('Sunglasses').length).toBeGreaterThan(0)
  click('Vacation sun')
  expect(group.getAllByText('Sunglasses')).toHaveLength(4)
  const firstSet = items()
  expect(new Set(firstSet).size).toBe(4)
  click('Refresh')
  expect(group.getAllByText('Sunglasses')).toHaveLength(4)
  expect(items().some(item => firstSet.includes(item))).toBe(false)
})

it('preserves return context, price and free detector links and separates browsing from generation', () => {
  showPreview()
  expect(screen.getByText(/Generating four looks requires 4 credits/)).toBeVisible()
  expect(screen.getByText(/No photo or credits needed/)).toBeVisible()
  for (const name of ['Sign in to explore', 'Open Style Explorer']) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', signInHref)
  }
  expect(screen.getByRole('link', { name: 'View pricing' })).toHaveAttribute('href', '/en/pricing')
  expect(screen.getByRole('link', { name: 'Free face check' })).toHaveAttribute('href', '/en/face-shape-detector')
})

it('keeps the translated marketing route intact outside English', () => {
  render(<StyleExplorerMarketing locale="fr" signInHref="/fr/auth/signin" />)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('heroTitle')
  expect(screen.getByRole('link', { name: 'heroCtaSecondary' })).toHaveAttribute('href', '/fr/pricing')
})
