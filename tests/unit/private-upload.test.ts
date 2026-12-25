/** @jest-environment node */
import { waitUntil } from '@vercel/functions'
import { NextRequest } from 'next/server'
import { POST as reserve } from '@/app/api/private-upload/reserve/route'
import { POST as analyze } from '@/app/api/face-analysis/submit/route'
import { POST as tryOn } from '@/app/api/try-on/submit/route'
import { stageUpload } from '../../cloudflare-router/private-upload'
import { redeemUpload } from '@/lib/private-upload-server'
import { stagePath, receiptField, type Purpose } from '@/lib/private-upload-policy'
import { prisma } from '@/lib/prisma'
import { readR2Media } from '@/lib/consumer-r2-media'
import { requireAuthWithUser } from '@/lib/api-auth'
import { checkUserQuota } from '@/lib/quota'
import { submitTryOnTask } from '@/lib/tryon-service'
import { submitFaceAnalysis } from '@/lib/face-analysis-service'

jest.mock('@/lib/api-auth', () => ({ requireAuthWithUser: jest.fn() }))
jest.mock('@/lib/prisma', () => ({ prisma: {
  $transaction: jest.fn(), consumerMediaStaging: { count: jest.fn(), createMany: jest.fn() },
  tryOnTask: { findUnique: jest.fn() }, faceAnalysisTask: { findUnique: jest.fn() },
} }))
jest.mock('@/lib/consumer-r2-media', () => ({ readR2Media: jest.fn() }))
jest.mock('@/lib/logger', () => ({ getRequestContext: () => ({}), getRequestLanguageContext: () => ({}),
  logger: { debug: jest.fn(), info: jest.fn(), error: jest.fn(), warn: jest.fn() } }))
jest.mock('@/lib/quota', () => ({ checkUserQuota: jest.fn(), getNextQuotaSource: () => 'free_trial' }))
jest.mock('@/lib/tryon-service', () => ({ submitTryOnTask: jest.fn() }))
jest.mock('@/lib/face-analysis-service', () => ({ submitFaceAnalysis: jest.fn() }))
jest.mock('@/lib/face-analysis-admission', () => ({ reserveOrReplaySubmission: jest.fn().mockResolvedValue(null) }))
jest.mock('@vercel/functions', () => ({ waitUntil: jest.fn() }), { virtual: true })

const original = process.env
const owner = 'synthetic-owner'
const submission = 'synthetic-submission'
const site = 'https://www.visutry.com'
const pixels = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, n])
const store = new Map<string, ArrayBuffer>()
const pending = new Set<string>()
const put = jest.fn(async (key: string, data: ArrayBuffer, options: unknown): Promise<{ key: string } | null> => {
  if (!pending.has('r2:' + key) || store.has(key)) return null
  store.set(key, data)
  return { key }
})
const env = { ROUTER_ENV: 'production', VERCEL_ORIGIN: 'https://visutry.vercel.app', TRYON_MEDIA: { put } }
const send = jest.fn(async (req: Request) => {
  expect(req.url).toBe(env.VERCEL_ORIGIN + '/api/private-upload/reserve')
  expect(await req.clone().json()).toEqual({ owner, submission, purpose: expect.any(String) })
  return reserve(req)
})
const auth = requireAuthWithUser as jest.Mock
const count = prisma.consumerMediaStaging.count as jest.Mock
function request(purpose: Purpose) {
  const form = finalForm()
  form.set('purpose', purpose)
  form.set('userImage', new File([pixels(1)], 'a.jpg', { type: 'image/jpeg' }))
  if (purpose === 'try-on') form.set('itemImage', new File([pixels(2)], 'b.jpg', { type: 'image/jpeg' }))
  return new Request(site + stagePath, { method: 'POST', body: form, headers: {
    cookie: 'test=fixture', 'content-length': '2048', origin: site, 'sec-fetch-site': 'same-origin',
  } })
}
function finalForm(receipt?: string) {
  const form = new FormData()
  form.set('expectedUserId', owner)
  form.set('clientSubmissionId', submission)
  if (receipt) form.set(receiptField, receipt)
  return form
}
function submit(form: FormData, purpose: Purpose) {
  const req = new NextRequest(site + '/api/' + (purpose === 'face' ? 'face-analysis' : 'try-on') + '/submit',
    { method: 'POST', body: form, headers: { 'x-visutry-face-analysis-protocol': 'async-v1-keyed' } })
  return purpose === 'face' ? analyze(req) : tryOn(req)
}
beforeEach(() => {
  process.env = { ...original, VERCEL_ENV: 'production', NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE: 'enabled',
    PRIVATE_UPLOAD_SECRET: 'synthetic-fixture-only-'.repeat(3), CONSUMER_MEDIA_WRITE_PROVIDER: 'r2',
    CONSUMER_MEDIA_R2_BUCKET: 'visutry-consumer-media-prod' }
  delete process.env.CONSUMER_MEDIA_R2_CANARY_USER_IDS
  jest.clearAllMocks()
  pending.clear()
  store.clear()
  auth.mockResolvedValue({ ok: true, userId: owner, user: { id: owner } })
  ;(checkUserQuota as jest.Mock).mockReturnValue({ allowed: true })
  ;(prisma.$transaction as jest.Mock).mockImplementation(fn => fn(prisma))
  count.mockImplementation(filter => filter
    ? filter.where.reference.in.filter((ref: string) => pending.has(ref)).length : pending.size)
  ;(prisma.consumerMediaStaging.createMany as jest.Mock).mockImplementation(({ data }) => {
    for (const entry of data) pending.add(entry.reference)
  })
  ;(readR2Media as jest.Mock).mockImplementation((ref: string) => ({
    bytes: store.get(ref.slice(3)), contentType: 'image/jpeg',
  }))
  ;(submitTryOnTask as jest.Mock).mockResolvedValue({ status: 'processing', taskId: 'test' })
  ;(submitFaceAnalysis as jest.Mock).mockResolvedValue({ status: 'processing', taskId: 'test' })
})
afterEach(() => { process.env = original; jest.restoreAllMocks() })

it.each(['face', 'try-on'] as const)('round trips %s through actual reservation, Worker, receipt and submit route', async purpose => {
  const res = await stageUpload(request(purpose), env, send)
  expect(res.status).toBe(200)
  expect(res.headers.get('cache-control')).toBe('private, no-store')
  const body = await res.json()
  expect(Object.keys(body)).toEqual(['receipt'])
  expect(body.receipt).not.toContain(owner)
  expect(put).toHaveBeenCalledTimes(purpose === 'face' ? 1 : 2)
  for (const [key,, opts] of put.mock.calls) {
    expect(opts).toEqual({ onlyIf: { etagDoesNotMatch: '*' },
      httpMetadata: { contentType: 'image/jpeg', cacheControl: 'private, no-store' },
      customMetadata: { 'visutry-key': key } })
  }
  const form = finalForm(body.receipt)
  expect((await submit(form, purpose)).ok).toBe(true)
  const mock = (purpose === 'face' ? submitFaceAnalysis : submitTryOnTask) as jest.Mock
  expect(mock).toHaveBeenCalledTimes(1)
  const args = mock.mock.calls[0]
  expect(new Uint8Array(await args[1].arrayBuffer())).toEqual(pixels(1))
  if (purpose === 'try-on') expect(new Uint8Array(await args[2].arrayBuffer())).toEqual(pixels(2))
  expect(args.at(-1)).toMatchObject({ clientSubmissionId: submission, ...(purpose === 'face'
    ? { stagedSource: [...pending][0] } : { stagedSources: [...pending] }) })
  expect(waitUntil).toHaveBeenCalledTimes(purpose === 'face' ? 1 : 0)
  pending.clear()
  expect((await submit(form, purpose)).status).toBe(409)
  expect(mock).toHaveBeenCalledTimes(1)
})
it('denies wrong owner, purpose, key, duplicate, mixed, corrupt and expired receipts before reading storage', async () => {
  const { receipt } = await (await stageUpload(request('face'), env, send)).json()
  const form = finalForm(receipt)
  expect(await redeemUpload(form, owner, submission, 'try-on')).toBeNull()
  form.set('expectedUserId', 'another')
  expect(await redeemUpload(form, 'another', submission, 'face')).toBeNull()
  form.set('expectedUserId', owner)
  form.set('clientSubmissionId', 'other')
  expect(await redeemUpload(form, owner, 'other', 'face')).toBeNull()
  for (const f of ['userImage', receiptField, 'expectedUserId', 'clientSubmissionId']) {
    const mixed = finalForm(receipt)
    mixed.append(f, 'extra')
    expect(await redeemUpload(mixed, owner, submission, 'face')).toBeNull()
  }
  expect((await submit(finalForm('x' + receipt), 'face')).status).toBe(409)
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 121000)
  expect(await redeemUpload(finalForm(receipt), owner, submission, 'face').catch(() => null)).toBeNull()
  expect(readR2Media).not.toHaveBeenCalled()
  expect(submitFaceAnalysis).not.toHaveBeenCalled()
})
it('no stage for disabled, unauthenticated, over quota, cross-site or saturated reservations', async () => {
  const attempt = async () => expect((await stageUpload(request('face'), env, send)).status).toBe(403)
  const foreign = request('face')
  foreign.headers.set('origin', 'https://example.org')
  expect((await stageUpload(foreign, env, send)).status).toBe(403)
  expect(send).not.toHaveBeenCalled()
  auth.mockResolvedValueOnce({ ok: false })
  await attempt()
  ;(checkUserQuota as jest.Mock).mockReturnValueOnce({ allowed: false })
  await attempt()
  count.mockResolvedValueOnce(64)
  await attempt()
  delete process.env.NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE
  await attempt()
  expect(put).not.toHaveBeenCalled()
})
it('leaves partial writes tracked and returns neither a receipt nor a dispatch', async () => {
  put.mockImplementationOnce(async (key, bytes) => { store.set(key, bytes); return { key } }).mockResolvedValueOnce(null)
  const res = await stageUpload(request('try-on'), env, send)
  expect([res.status, await res.text(), pending.size, store.size]).toEqual([403, '', 2, 1])
  expect(submitTryOnTask).not.toHaveBeenCalled()
})

it('allows other authenticated owners but never grants a reservation for someone else', async () => {
  auth.mockResolvedValue({ ok: true, userId: 'second', user: { id: 'second' } })
  expect((await stageUpload(request('face'), env, send)).status).toBe(403)
  expect(put).not.toHaveBeenCalled()
  const form = finalForm()
  form.set('expectedUserId', 'second')
  form.set('purpose', 'face')
  form.set('userImage', new File([pixels(1)], 'image', { type: 'image/jpeg' }))
  const req = new Request(site + stagePath, { method: 'POST', body: form, headers: request('face').headers })
  const result = await stageUpload(req, env, reserve)
  expect(result.status).toBe(200)
  expect(put).toHaveBeenCalledTimes(1)
  const submitted = finalForm((await result.json()).receipt)
  submitted.set('expectedUserId', 'second')
  expect((await redeemUpload(submitted, 'second', submission, 'face'))?.refs).toEqual([...pending])
})
it('disabling new uploads drains existing receipts; wrong providers, environments and missing keys fail closed', async () => {
  const result = await stageUpload(request('face'), env, send)
  const form = finalForm((await result.json()).receipt)
  const refuse = async () => expect((await stageUpload(request('face'), env, send)).status).toBe(403)
  delete process.env.NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE
  await refuse()
  expect((await redeemUpload(form, owner, submission, 'face'))?.refs).toEqual([...pending])
  process.env.NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE = 'enabled'
  process.env.VERCEL_ENV = 'preview'
  await refuse()
  process.env.VERCEL_ENV = 'production'
  process.env.CONSUMER_MEDIA_WRITE_PROVIDER = 'vercel-blob'
  await refuse()
  process.env.CONSUMER_MEDIA_WRITE_PROVIDER = 'r2'
  delete process.env.PRIVATE_UPLOAD_SECRET
  await refuse()
  expect(put).toHaveBeenCalledTimes(1)
})
