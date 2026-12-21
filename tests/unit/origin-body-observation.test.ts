/** @jest-environment node */

import { logger } from '@/lib/logger'
import { observeUploadSizes, withOriginBodyObservation } from '@/lib/origin-body-observation'

jest.mock('@/lib/logger', () => ({ logger: { info: jest.fn(), warn: jest.fn() } }))
const media = '/api/try-on/[id]/media/[kind]'
const original = process.env
const last = () => JSON.parse((logger.info as jest.Mock).mock.calls.slice(-1)[0][1].split('origin_body_bytes:')[1])

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(process.stdout, 'write').mockImplementation(() => true)
  process.env = { ...original, VERCEL_ENV: 'production', APP_ENV: 'production' }
})
afterEach(() => {
  jest.restoreAllMocks()
  process.env = original
})

it('keeps declared multipart size separate from file bytes and never logs request data', async () => {
  const req = new Request('https://example.org/private-id', {
    method: 'POST', headers: { 'content-length': '512', authorization: 'private-token' }, body: 'unread',
  })
  const form = new FormData()
  form.append('label', 'private-name')
  form.append('a', new Blob(['123']), 'private-a.png')
  form.append('b', new Blob(['4567']), 'private-b.png')
  await withOriginBodyObservation('/api/try-on/submit', async (r: Request) => {
    observeUploadSizes(r, form)
    return new Response('ok')
  })(req)
  expect(last()).toEqual({ route: '/api/try-on/submit', httpStatus: 200, requestDeclaredBytes: 512,
    uploadFileBytes: 7, responseDeclaredBytes: null })
  expect(JSON.stringify((logger.info as jest.Mock).mock.calls)).not.toContain('private')
  expect(req.bodyUsed).toBe(false)
  expect(process.stdout.write).toHaveBeenCalledWith('origin_body_bytes:' + JSON.stringify(last()) + '\n')
})

it('preserves private media responses, null bodies, unknown lengths and handler failures', async () => {
  const req = new Request('https://example.org/private-id')
  const res = new Response('image', { headers: { 'content-length': '5', 'cache-control': 'private, no-store' } })
  const run = (value: Response) => withOriginBodyObservation(media, async (_r: Request) => value)(req)
  expect(await run(res)).toBe(res)
  expect(res.bodyUsed).toBe(false)
  expect(last()).toMatchObject({ route: media, responseDeclaredBytes: 5, requestDeclaredBytes: null })
  await run(Response.redirect('https://example.org/private', 307))
  expect(last()).toMatchObject({ httpStatus: 307, responseDeclaredBytes: 0 })
  await run(new Response('denied', { status: 403, headers: { 'content-length': '1e3' } }))
  expect(last()).toMatchObject({ httpStatus: 403, responseDeclaredBytes: null })
  const error = new Error('private failure')
  await expect(withOriginBodyObservation(media, async (_r: Request) => { throw error })(req)).rejects.toBe(error)
  expect(last()).toMatchObject({ httpStatus: null, responseDeclaredBytes: null })
  expect(JSON.stringify((logger.info as jest.Mock).mock.calls)).not.toContain('private')
  ;(process.stdout.write as jest.Mock).mockImplementationOnce(() => { throw error })
  expect(await run(res)).toBe(res)
  expect(last()).toMatchObject({ httpStatus: 200, responseDeclaredBytes: 5 })
  ;(logger.info as jest.Mock).mockImplementationOnce(() => { throw error })
  expect(await run(res)).toBe(res)
})

it('skips local runs and marks incomplete intervals once per route per instance', async () => {
  const req = new Request('https://example.org/')
  const run = withOriginBodyObservation('/api/face-analysis/submit', async (_r: Request) => new Response(null))
  process.env.APP_ENV = 'local'
  await run(req)
  expect(logger.info).not.toHaveBeenCalled()
  expect(process.stdout.write).not.toHaveBeenCalled()
  process.env.APP_ENV = 'production'
  const now = jest.spyOn(Date, 'now').mockReturnValue(60000)
  try {
    for (let i = 0; i < 123; i++) await run(req)
    expect(logger.info).toHaveBeenCalledTimes(120)
    expect(process.stdout.write).toHaveBeenCalledTimes(120)
    expect(logger.warn).toHaveBeenCalledTimes(1)
    now.mockReturnValue(120000)
    await run(req)
    expect(logger.info).toHaveBeenCalledTimes(121)
  } finally {
    now.mockRestore()
  }
})
