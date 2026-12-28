/** @jest-environment jsdom */
import { render, screen, fireEvent } from '@testing-library/react'
import { DemoStylistBrief } from '@/components/store/DemoStylistBrief'

const frame = {
  id: 'frame1', sku: 'VT-DEMO-001', name: 'VT Rowan', shape: 'round', imageUrl: null,
  productUrl: null, price: null, currency: null, material: 'metal', color: 'silver',
  widthClass: null, styleTags: [], productBrand: null, reason: 'Round frame with a silver finish.',
}
const original = global.fetch
afterEach(() => { global.fetch = original })

it('searches the session catalog without photos, clears stale previews and reports no matches', async () => {
  const apply = jest.fn()
  const request = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { stylistStatus: 'MATCH', frames: [frame] } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { stylistStatus: 'NO_MATCH', frames: [] } }) })
  global.fetch = request
  render(<DemoStylistBrief merchantSlug="visutry-demo-optical" merchantSessionId="s" catalog={[frame]} onApply={apply} />)
  expect(request).not.toHaveBeenCalled()
  expect(screen.getByText(/not for sale/)).toBeTruthy()
  fireEvent.change(screen.getByRole('combobox', { name: /shape/i }), { target: { value: 'round' } })
  fireEvent.click(screen.getByRole('button', { name: 'Find frames' }))
  expect(await screen.findByText('VT Rowan')).toBeTruthy()
  const [url, init] = request.mock.calls[0]
  expect(url).toBe('/api/store/sessions/recommend')
  expect(JSON.parse(init.body)).toMatchObject({
    merchantSessionId: 's', stylist: { shape: 'round', preparedOnly: true },
  })
  expect(apply).toHaveBeenLastCalledWith({ shape: 'round', preparedOnly: true })
  fireEvent.click(screen.getByRole('checkbox'))
  expect(screen.queryByText('VT Rowan')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Find frames' }))
  expect(await screen.findByText(/No matches/)).toBeTruthy()
  expect(JSON.parse(request.mock.calls[1][1].body).stylist.preparedOnly).toBe(false)
  expect(apply).toHaveBeenLastCalledWith(null)
})
