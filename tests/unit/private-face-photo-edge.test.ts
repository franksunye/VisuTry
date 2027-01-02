/** @jest-environment node */
import { NextRequest } from 'next/server'
import { GET as photo } from '@/app/api/face-analysis/[id]/photo/route'
import { GET as fallback } from '@/app/api/face-analysis/authorized/[id]/photo/route'
import { serializeFaceAnalysisTask } from '@/lib/face-analysis-serialization-cloudflare'
import { requireAuth } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { readR2Media } from '@/lib/consumer-r2-media'
import { faceAnalysisPhotoPath } from '@/lib/tryon-edge-read'
import { approvalHeader, assetHeader, nonceHeader, expiryHeader } from '@/lib/tryon-edge-policy'
import { wwwWorkerRouteMatch } from '../../cloudflare-router/b4-production-routes'
import { privateMedia } from '../../cloudflare-router/private-media'

jest.mock('@/lib/api-auth', () => ({ requireAuth: jest.fn() }))
jest.mock('@/lib/prisma', () => ({ prisma: { faceAnalysisTask: { findFirst: jest.fn() } } }))
jest.mock('@/lib/logger', () => ({ getRequestContext: jest.fn(), logger: { error: jest.fn() } }))
jest.mock('@/lib/consumer-r2-media', () => ({
  ConsumerMediaNotFound: class extends Error {}, readR2Media: jest.fn(),
}))

const original = process.env
const id = 'synthetic-analysis'
const leaf = '0139a164-d833-4db8-b9cf-3bf176420811'
const key = 'face-analysis/' + leaf
const row = {
  id, userImageUrl: 'r2:' + key, metadata: { mediaProvider: 'r2' }, retentionStatus: 'ACTIVE',
  status: 'COMPLETED', reportUnlocked: true, detectedShape: null, confidence: null, basicResult: null,
  fullResult: null, errorMessage: null, createdAt: new Date(), expiresAt: null,
}
const bytes = new Uint8Array([137, 80, 78, 71, 0, 255])
const url = 'https://www.visutry.com/api/face-analysis/authorized/' + id + '/photo'
const req = () => new Request(url, { headers: { cookie: 'synthetic=1', [assetHeader]: 'ignored' } })
const get = jest.fn(async (key: string) => ({
  key, size: bytes.length, body: new Response(bytes).body!,
  customMetadata: { 'visutry-key': key },
  httpMetadata: { contentType: 'image/png', cacheControl: 'private, no-store' },
}))
const env = { VERCEL_ORIGIN: 'https://visutry.vercel.app', ROUTER_ENV: 'production', TRYON_MEDIA: { get } }
const send = jest.fn(async (request: Request) => {
  expect(request.url).toBe(env.VERCEL_ORIGIN + '/api/face-analysis/' + id + '/photo')
  expect(request.headers.has(assetHeader)).toBe(false)
  return photo(new NextRequest(request.url, { headers: request.headers }), { params: { id } })
})

beforeEach(() => {
  jest.clearAllMocks()
  process.env = { ...original, APP_ENV: 'local', VERCEL_ENV: 'production',
    TRYON_EDGE_READS: 'on', CONSUMER_MEDIA_R2_BUCKET: 'visutry-consumer-media-prod' }
  ;(requireAuth as jest.Mock).mockResolvedValue({ ok: true, userId: 'owner' })
  ;(prisma.faceAnalysisTask.findFirst as jest.Mock).mockResolvedValue(row)
  ;(readR2Media as jest.Mock).mockResolvedValue({ bytes: bytes.buffer, contentType: 'image/png' })
})
afterEach(() => { process.env = original })

it('moves only the unlocked R2 photo bytes from the app to the Worker with identical output', async () => {
  const before = await fallback(new NextRequest(url), { params: { id } })
  expect(before.status).toBe(200)
  expect(readR2Media).toHaveBeenCalledTimes(1)
  const path = serializeFaceAnalysisTask(row).userImageUrl
  expect(path).toBe(new URL(url).pathname)
  expect(wwwWorkerRouteMatch(path, '')?.pattern).toBe('www.visutry.com/api/face-analysis/authorized/*')
  for (const route of ['/api/face-analysis/submit', '/api/face-analysis/history',
    '/api/face-analysis/' + id + '/photo', '/api/admin/face-analysis/' + id + '/photo']) {
    expect(wwwWorkerRouteMatch(route, '')).toBeFalsy()
  }
  const result = await privateMedia(req(), env, send)
  expect(new Uint8Array(await result!.arrayBuffer())).toEqual(new Uint8Array(await before.arrayBuffer()))
  expect(result?.headers.get('content-type')).toBe('image/png')
  expect(result?.headers.get('cache-control')).toBe('private, no-store')
  expect(result?.headers.get('x-visutry-media-source')).toBe('r2')
  for (const h of [assetHeader, nonceHeader, expiryHeader, approvalHeader, 'location', 'set-cookie']) {
    expect(result?.headers.has(h)).toBe(false)
  }
  expect(prisma.faceAnalysisTask.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: { id, userId: 'owner', status: 'COMPLETED', reportUnlocked: true },
  }))
  expect(get).toHaveBeenCalledWith(key)
  expect(readR2Media).toHaveBeenCalledTimes(1)
  expect(send).toHaveBeenCalledTimes(1)
  expect(requireAuth).toHaveBeenCalledTimes(2)
})

it('keeps locked and expired URLs empty, and legacy or disabled URLs unchanged', () => {
  expect(serializeFaceAnalysisTask({ ...row, reportUnlocked: false }).userImageUrl).toBe('')
  expect(serializeFaceAnalysisTask({ ...row, expiresAt: new Date(0) }).userImageUrl).toBe('')
  const old = '/api/face-analysis/' + id + '/photo'
  expect(faceAnalysisPhotoPath(id, 'legacy')).toBe(old)
  expect(faceAnalysisPhotoPath(id, 'r2:tryon/user/' + leaf)).toBe(old)
  process.env.TRYON_EDGE_READS = 'off'
  expect(serializeFaceAnalysisTask(row).userImageUrl).toBe(old)
})

it('requires fresh access on every read and does not touch storage on denial or expiry', async () => {
  ;(requireAuth as jest.Mock).mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 401 }) })
  expect((await privateMedia(req(), env, send))?.status).toBe(401)
  for (const task of [null, { ...row, expiresAt: new Date(0) }, { ...row, retentionStatus: 'PENDING_DELETE' }]) {
    ;(prisma.faceAnalysisTask.findFirst as jest.Mock).mockResolvedValueOnce(task)
    expect((await privateMedia(req(), env, send))?.status).toBe(404)
  }
  ;(prisma.faceAnalysisTask.findFirst as jest.Mock).mockResolvedValueOnce({ ...row, metadata: {} })
  expect((await privateMedia(req(), env, send))?.status).toBe(502)
  expect(requireAuth).toHaveBeenCalledTimes(5)
  expect(get).not.toHaveBeenCalled()
  expect(readR2Media).not.toHaveBeenCalled()
})

it('only accepts the dedicated path and reauthorizes a storage outage', async () => {
  expect(await privateMedia(new Request(url.replace('/authorized', '')), env, send)).toBeNull()
  expect((await privateMedia(new Request(url + '/extra'), env, send))?.status).toBe(404)
  expect((await privateMedia(new Request(url, { method: 'POST' }), env, send))?.status).toBe(405)
  expect(send).not.toHaveBeenCalled()
  get.mockRejectedValueOnce(new Error('unavailable'))
  const result = await privateMedia(req(), env, send)
  expect(result?.headers.get('x-visutry-media-source')).toBe('origin')
  expect(send).toHaveBeenCalledTimes(2)
  expect(requireAuth).toHaveBeenCalledTimes(2)
  expect(readR2Media).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[1][0].headers.has(nonceHeader)).toBe(false)
})

it('falls back to authenticated origin bytes if the Worker binding or production switch is unavailable', async () => {
  for (const disabled of [false, true]) {
    if (disabled) process.env.TRYON_EDGE_READS = 'off'
    const result = await privateMedia(req(), disabled ? env : { ...env, TRYON_MEDIA: undefined }, send)
    expect(result?.headers.get('x-visutry-media-source')).toBe('origin')
    expect(result?.headers.get('cache-control')).toBe('private, no-store')
    expect(new Uint8Array(await result!.arrayBuffer())).toEqual(bytes)
  }
  expect(requireAuth).toHaveBeenCalledTimes(2)
  expect(get).not.toHaveBeenCalled()
})

it('returns no photo for a missing or unauthorized task even when the alias hits Next directly', async () => {
  ;(prisma.faceAnalysisTask.findFirst as jest.Mock).mockResolvedValueOnce(null)
  const response = await fallback(new NextRequest(url), { params: { id } })
  expect(response.status).toBe(404)
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(readR2Media).not.toHaveBeenCalled()
})
