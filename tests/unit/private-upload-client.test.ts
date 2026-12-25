/** @jest-environment node */
import { stageIfEnabled } from '@/lib/private-upload-client'
import { receiptField, stagePath } from '@/lib/private-upload-policy'

const original = process.env
const receipt = 'synthetic-proof-fixture'.repeat(4)
const originalFetch = globalThis.fetch
const send = jest.fn()
beforeEach(() => {
  process.env = { ...original, NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE: 'enabled' }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    location: { origin: 'https://www.visutry.com' },
  } })
  send.mockReset().mockImplementation(async () => Response.json({ receipt }))
  globalThis.fetch = send
})
afterEach(() => {
  process.env = original
  globalThis.fetch = originalFetch
  Reflect.deleteProperty(globalThis, 'window')
})
function form() {
  const data = new FormData()
  data.set('userImage', new File([new Uint8Array([255,216,255,1])], 'private-test.jpg', { type: 'image/jpeg' }))
  data.set('clientSubmissionId', 'one-key')
  data.set('geometryAnalysis', 'synthetic-geometry')
  return data
}
it('sends only media and stage metadata, preserves the original submission fields without binary', async () => {
  const data = form()
  const result = await stageIfEnabled(data, 'face', 'fixture')
  expect(send).toHaveBeenCalledTimes(1)
  const [url, opts] = send.mock.calls[0]
  expect(url).toBe(stagePath)
  expect(opts.body.get('userImage').name).toBe('image')
  expect(opts.body.has('geometryAnalysis')).toBe(false)
  expect(Object.fromEntries(result)).toEqual({ expectedUserId: 'fixture', clientSubmissionId: 'one-key',
    geometryAnalysis: 'synthetic-geometry', [receiptField]: receipt })
})
it('does not stage on default builds, cancellation, missing images or absent owners', async () => {
  const data = form()
  expect(await stageIfEnabled(data, 'face')).toBe(data)
  expect(await stageIfEnabled(data, 'face', 'fixture', AbortSignal.abort())).toBe(data)
  expect(await stageIfEnabled(data, 'try-on', 'fixture')).toBe(data)
  delete process.env.NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE
  expect(await stageIfEnabled(data, 'face', 'fixture')).toBe(data)
  expect(send).not.toHaveBeenCalled()
})
it('leaves a complete ordinary request and the original owner on failed staging, never calls a business API', async () => {
  const data = form()
  send.mockRejectedValueOnce(new Error('synthetic connection loss'))
  const result = await stageIfEnabled(data, 'face', 'fixture')
  expect(result.has('userImage')).toBe(true)
  expect(result.has(receiptField)).toBe(false)
  expect(result.get('expectedUserId')).toBe('fixture')
  expect(result.get('clientSubmissionId')).toBe('one-key')
  expect(send.mock.calls.map(call => call[0])).toEqual([stagePath])
})

it('keeps unsupported hosts and oversized payloads on the original path', async () => {
  const data = form()
  const huge = form()
  huge.set('userImage', new File([new Uint8Array(4194305)], 'image', { type: 'image/png' }))
  expect(await stageIfEnabled(huge, 'face', 'fixture')).toBe(huge)
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    location: { origin: 'https://preview.example.test' },
  } })
  expect(await stageIfEnabled(data, 'face', 'fixture')).toBe(data)
  expect(send).not.toHaveBeenCalled()
})
