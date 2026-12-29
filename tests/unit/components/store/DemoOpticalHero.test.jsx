import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { canShowDemoOpticalHero, DemoOpticalHero } from '@/components/store/DemoOpticalHero'

const merchant = { slug: 'visutry-demo-optical', isCanonicalVisuTryDemo: true, generativeTryOnAvailable: true }
const experience = { type: 'STORE', status: 'ACTIVE' }

test('only opens the English active Demo Optical store when try-on is available', () => {
  const eligible = (shop = {}, route = {}, locale = 'en') => canShowDemoOpticalHero({
    merchant: { ...merchant, ...shop }, experience: { ...experience, ...route },
  }, locale)
  expect(eligible()).toBe(true)
  expect(eligible({ slug: 'demo-canary' })).toBe(false)
  expect(eligible({ isCanonicalVisuTryDemo: false })).toBe(false)
  expect(eligible({ generativeTryOnAvailable: false })).toBe(false)
  expect(eligible({}, { type: 'CAMPAIGN' })).toBe(false)
  expect(eligible({}, { status: 'ARCHIVED' })).toBe(false)
  expect(eligible({}, {}, 'es')).toBe(false)
})

const frames = [
  { id: 'vt-rowan', name: 'VT Rowan', shape: 'round', imageUrl: '/assets/glasses-presets/round-classic.jpg' },
  { id: 'vt-lane', name: 'VT Lane', shape: 'rectangle', imageUrl: '/assets/glasses-presets/rectangle-classic.jpg' },
  { id: 'hidden', name: 'Unknown', shape: 'square', imageUrl: 'javascript:alert(1)' },
]

test('one title and separate direct routes to styling and the local catalog', () => {
  render(<DemoOpticalHero frames={frames} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Which pair.*feels like you/)
  expect(screen.getByRole('link', { name: 'AI Stylist' }).getAttribute('data-demo-stylist')).toBe('true')
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Find my frames' }).getAttribute('href')).toBe('/en/store/visutry-demo-optical?stylist=1')
  expect(screen.getByRole('link', { name: 'Browse all' }).getAttribute('href')).toBe('#featured-frames')
  expect(screen.getByText(/not for sale/i)).toBeTruthy()
  expect(screen.getByText('VT Lane')).toBeTruthy()
  expect(screen.getByText('VT Rowan')).toBeTruthy()
  expect(screen.queryByText('Unknown')).toBeNull()
})

test('shape, campaign and search shortcuts filter the actual frames and reset cleanly', () => {
  render(<DemoOpticalHero frames={frames} />)
  fireEvent.click(screen.getByRole('button', { name: 'Round' }))
  expect(screen.getByText('VT Rowan')).toBeTruthy()
  expect(screen.queryByText('VT Lane')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Lane' }))
  expect(screen.getByText('VT Lane')).toBeTruthy()
  expect(screen.queryByText('VT Rowan')).toBeNull()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'aviator' } })
  expect(screen.getByRole('status').textContent).toMatch(/No matching frames/)
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }))
  expect(screen.getAllByRole('article')).toHaveLength(2)
})

test('favorites are local to the visit and menu Escape returns focus', () => {
  const { unmount } = render(<DemoOpticalHero frames={frames} />)
  const menu = screen.getByRole('button', { name: 'Store menu' })
  fireEvent.click(menu)
  expect(menu.getAttribute('aria-expanded')).toBe('true')
  fireEvent.keyDown(menu, { key: 'Escape' })
  expect(menu.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(menu)
  fireEvent.click(screen.getByRole('button', { name: 'Save VT Lane' }))
  fireEvent.click(screen.getByRole('button', { name: 'Saved frames (1)' }))
  expect(screen.queryByText('VT Rowan')).toBeNull()
  expect(screen.getByRole('button', { name: 'Save VT Lane' }).getAttribute('aria-pressed')).toBe('true')
  unmount()
  render(<DemoOpticalHero frames={frames} />)
  fireEvent.click(screen.getByRole('button', { name: 'Saved frames (0)' }))
  expect(screen.getByRole('status').textContent).toMatch(/No favorites yet/)
})
