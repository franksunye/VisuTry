import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { StoreTryOnComparePanel } from '@/components/store/StoreTryOnComparePanel'

jest.mock('next-intl', () => ({ useTranslations: () => key => key }))
jest.mock('@/lib/try-on/batch-types', () => ({ FRAME_DISPATCH_STAGGER_MS: 0, sleep: async () => {} }))

const frames = [
  { id: 'a', name: 'VT Lane', shape: 'rectangle' },
  { id: 'b', name: 'VT Rowan', shape: 'round' },
]
const original = global.fetch
afterEach(() => { global.fetch = original })

function setup({ single = false, failSave = false, failPreview = false } = {}) {
  const comparisons = []
  const requests = []
  global.fetch = jest.fn(async (url, init) => {
    const body = JSON.parse(init.body)
    if (url.endsWith('/compare')) {
      comparisons.push(body)
      if (failSave && comparisons.length === 1) throw Error('Offline')
      return { ok: true, json: async () => ({ success: true }) }
    }
    if (!url.endsWith('/try-on')) throw Error(url)
    const id = body.merchantFrameId
    requests.push(id)
    if (failPreview && requests.length === 2) throw Error('Offline')
    return { ok: true, json: async () => ({ success: true, data: {
      source: 'PREPARED_DEMO', disclosure: 'PREPARED_DEMO', sourceRef: { assetKey: id }, imageUrl: '/' + id + '.png',
    } }) }
  })
  const panel = visible => (
    <React.StrictMode>
      <StoreTryOnComparePanel merchantSessionId="session" merchantSlug="visutry-demo-optical"
        locale="en" experienceType="STORE" selectedFrames={single ? frames.slice(0, 1) : frames} stylist stylistVisible={visible}
        experiencePolicy={{ tryOnEnabled: true, compareEnabled: true }}
        onError={jest.fn()} decisionResultHref="/en/result/sample" decisionResultToken="sample" />
    </React.StrictMode>
  )
  const { rerender } = render(panel(true))
  return { comparisons, requests, setVisible: visible => rerender(panel(visible)) }
}

const photo = id => screen.findByTestId('store-tryon-result-' + id)
const result = () => screen.queryByTestId('store-decision-result-continuation')

test('loads both images before comparing, retries only the broken asset and switches views without saving twice', async () => {
  const { comparisons, requests } = setup()
  fireEvent.load(await photo('a'))
  fireEvent.error(await photo('b'))
  expect(comparisons).toHaveLength(0)
  expect(result()).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Reload VT Rowan' }))
  fireEvent.load(await photo('b'))
  await screen.findByText('View your result')
  fireEvent.click(screen.getByRole('button', { name: 'Enlarge VT Rowan' }))
  expect(await photo('a')).not.toBeVisible()
  expect(await photo('b')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Side by side' }))
  expect(await photo('a')).toBeVisible()
  expect(requests).toEqual(['a', 'b'])
  expect(comparisons.map(c => c.frameIds)).toEqual([['a', 'b']])
})

test('retries a failed save using the original compare key and does not submit new portraits', async () => {
  const { comparisons, requests } = setup({ failSave: true })
  fireEvent.load(await photo('b'))
  fireEvent.load(await photo('a'))
  const retry = await screen.findByText('Retry saving comparison')
  expect(result()).toBeNull()
  fireEvent.click(retry)
  await screen.findByText('View your result')
  expect(requests).toEqual(['a', 'b'])
  expect(comparisons).toHaveLength(2)
  expect(comparisons[1].clientActionId).toEqual(comparisons[0].clientActionId)
})

test('failed API response retries just the missing preview', async () => {
  const { comparisons, requests } = setup({ failPreview: true })
  fireEvent.load(await photo('a'))
  fireEvent.click(await screen.findByText('Retry missing previews'))
  expect(result()).toBeNull()
  fireEvent.load(await photo('b'))
  await screen.findByText('View your result')
  expect(requests).toEqual(['a', 'b', 'b'])
  expect(comparisons).toHaveLength(1)
})

test('one frame waits for its image without recording a comparison', async () => {
  const { comparisons } = setup({ single: true })
  const frame = await photo('a')
  expect(result()).toBeNull()
  fireEvent.load(frame)
  await screen.findByText('View your result')
  expect(comparisons).toEqual([])
})

test('a late image while editing cannot save a comparison until the shopper returns', async () => {
  const { comparisons, setVisible } = setup()
  fireEvent.load(await photo('a'))
  setVisible(false)
  fireEvent.load(await photo('b'))
  expect(comparisons).toHaveLength(0)
  setVisible(true)
  await screen.findByText('View your result')
  expect(comparisons).toHaveLength(1)
})
