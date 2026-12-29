import React from 'react'
import { render, screen } from '@testing-library/react'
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

test('one title and separate direct routes to styling and the local catalog', () => {
  render(<DemoOpticalHero frames={[
    { name: 'VT Rowan', imageUrl: '/assets/glasses-presets/round-classic.jpg' },
    { name: 'VT Lane', imageUrl: '/assets/glasses-presets/rectangle-classic.jpg' },
    { name: 'Unknown', imageUrl: 'javascript:alert(1)' },
  ]} />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Find my frames' }).getAttribute('href')).toBe('/en/store/visutry-demo-optical?stylist=1')
  expect(screen.getByRole('link', { name: 'Browse all' }).getAttribute('href')).toBe('#featured-frames')
  expect(screen.getByText(/not for sale/i)).toBeTruthy()
  expect(screen.getByText('VT Lane')).toBeTruthy()
  expect(screen.getByText('VT Rowan')).toBeTruthy()
  expect(screen.queryByText('Unknown')).toBeNull()
})
