/** @jest-environment node */
import { NextRequest } from 'next/server'
import { GET as owner } from '@/app/api/try-on/[id]/media/[kind]/route'
import { GET as admin } from '@/app/api/admin/try-on/[id]/media/[kind]/route'
import { GET as direct } from '@/app/api/try-on/authorized/[audience]/[id]/media/[kind]/route'
import { requireAuth, requireAdmin } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { serveLegacyTryOnMedia } from '@/lib/tryon-media-response'
import { tryOnMediaPath, adminTryOnMediaPath, publicTryOnShareResultPath } from '@/lib/tryon-media'
import { approvalHeader, assetHeader, nonceHeader, expiryHeader } from '@/lib/tryon-edge-policy'
import { privateMedia } from '../../cloudflare-router/private-media'
import { wwwWorkerRouteMatch } from '../../cloudflare-router/b4-production-routes'

jest.mock('@/lib/api-auth', () => ({ requireAdmin: jest.fn(), requireAuth: jest.fn() }))
jest.mock('@/lib/logger', () => ({ getRequestContext: jest.fn(), logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn() } }))
jest.mock('@/lib/prisma', () => ({ prisma: { tryOnTask: { findUnique: jest.fn(), findFirst: jest.fn() } } }))
jest.mock('@/lib/tryon-media-response', () => ({ serveLegacyTryOnMedia: jest.fn() }))

const origin = 'https://www.visutry.com'
const taskId = 'fixture1'
const uuid = '0139a164-d833-4db8-b9cf-3bf176420811'
const data = {
  userId: 'test-owner', origin: 'CONSUMER', retentionStatus: 'ACTIVE', expiresAt: null,
  userImageUrl: 'r2:tryon/user/' + uuid, itemImageUrl: 'r2:tryon/item/' + uuid,
  resultImageUrl: 'r2:tryon/result/' + taskId,
}
const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 255])
const object = (key: string) => ({
  key, size: bytes.length, body: new Response(bytes).body!,
  customMetadata: { 'visutry-key': key },
  httpMetadata: { contentType: 'image/png', cacheControl: 'private, no-store' },
})
const get = jest.fn(async (key: string) => object(key))
const env = { VERCEL_ORIGIN: 'https://visutry.vercel.app', ROUTER_ENV: 'production', TRYON_MEDIA: { get } }
const send = jest.fn(async (request: Request) => {
  const path = new URL(request.url).pathname
  const handler = path.startsWith('/api/admin/') ? admin : owner
  return handler(new NextRequest(request.url, { headers: request.headers }),
    { params: { id: taskId, kind: path.split('/').pop()! } })
})
const req = (audience = 'owner', kind = 'result') => new Request(origin + '/api/try-on/authorized/' + audience + '/' + taskId + '/media/' + kind,
  { headers: { cookie: 'test=fixture', [assetHeader]: 'ignored', [nonceHeader]: uuid, 'x-forwarded-host': 'ignored' } })
const original = process.env
beforeEach(() => {
  jest.clearAllMocks()
  process.env = { ...original, APP_ENV: 'local', VERCEL_ENV: 'production', CONSUMER_MEDIA_R2_BUCKET: 'visutry-consumer-media-prod' }
  for (const fn of [requireAuth, requireAdmin]) (fn as jest.Mock).mockResolvedValue({ ok: true, userId: data.userId })
  for (const fn of [prisma.tryOnTask.findUnique, prisma.tryOnTask.findFirst]) (fn as jest.Mock).mockResolvedValue(data)
  ;(serveLegacyTryOnMedia as jest.Mock).mockImplementation(async () => new Response(bytes, { headers: { 'content-type': 'image/png' } }))
})
afterEach(() => { process.env = original })

it.each(['admin', 'owner'])('checks %s authorization per image and keeps the storage response private', async audience => {
  for (const kind of ['user', 'item', 'result'] as const) {
    const path = (audience === 'admin' ? adminTryOnMediaPath : tryOnMediaPath)(taskId, kind)
    expect(origin + path).toBe(req(audience, kind).url)
    expect(wwwWorkerRouteMatch(path, '')?.pattern).toBe('www.visutry.com/api/try-on/authorized/*')
    const result = await privateMedia(req(audience, kind), env, send)
    expect(result?.status).toBe(200)
    expect(result?.headers.get('cache-control')).toBe('private, no-store')
    expect(result?.headers.get('x-visutry-media-source')).toBe('r2')
    expect(result?.headers.get('content-type')).toBe('image/png')
    expect(result?.headers.get('x-robots-tag')).toContain('noindex')
    expect(new Uint8Array(await result!.arrayBuffer())).toEqual(bytes)
    for (const name of [assetHeader, nonceHeader, approvalHeader, expiryHeader, 'location', 'set-cookie']) {
      expect(result?.headers.has(name)).toBe(false)
    }
    expect(get).toHaveBeenLastCalledWith('tryon/' + kind + '/' + (kind === 'result' ? taskId : uuid))
    const sent = send.mock.calls.at(-1)![0]
    expect(sent.headers.has(assetHeader)).toBe(false)
    expect(sent.headers.has('x-forwarded-host')).toBe(false)
    expect(sent.headers.get(nonceHeader)).not.toBe(uuid)
    expect(sent.headers.get('cookie')).toBe('test=fixture')
  }
  expect(audience === 'admin' ? requireAdmin : requireAuth).toHaveBeenCalledTimes(3)
  expect(serveLegacyTryOnMedia).not.toHaveBeenCalled()
})

it('denies unauthenticated, wrong audience, wrong user, missing, expired and deleting tasks before storage', async () => {
  for (const a of ['owner', 'admin']) {
    const auth = a === 'owner' ? requireAuth : requireAdmin
    const lookup = a === 'owner' ? prisma.tryOnTask.findUnique : prisma.tryOnTask.findFirst
    for (const status of [401, 403]) {
      ;(auth as jest.Mock).mockResolvedValueOnce({ ok: false, response: new Response(null, { status }) })
      expect((await privateMedia(req(a), env, send))?.status).toBe(status)
    }
    for (const row of [null, { ...data, expiresAt: new Date(0) }, { ...data, retentionStatus: 'PENDING_DELETE' },
      { ...data, resultImageUrl: null }]) {
      ;(lookup as jest.Mock).mockResolvedValueOnce(row)
      expect((await privateMedia(req(a), env, send))?.status).toBe(404)
    }
  }
  ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValueOnce({ ...data, userId: 'different-owner' })
  expect((await privateMedia(req(), env, send))?.status).toBe(403)
  expect(get).not.toHaveBeenCalled()
  expect(serveLegacyTryOnMedia).not.toHaveBeenCalled()
  expect(prisma.tryOnTask.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: taskId, origin: 'CONSUMER' } }))
})

it('fails closed on stale, missing and mixed decisions even for a valid cookie', async () => {
  let saved: Response | undefined
  const capture = async (request: Request) => {
    const response = await send(request)
    saved = response.clone()
    return response
  }
  expect((await privateMedia(req(), env, capture))?.status).toBe(200)
  get.mockClear()
  for (const audience of ['admin', 'owner']) {
    expect((await privateMedia(req(audience), env, async () => saved!.clone()))?.status).toBe(502)
  }
  expect((await privateMedia(req(), env, async r => {
    const response = await send(r)
    response.headers.set(expiryHeader, '1')
    return response
  }))?.status).toBe(502)
  expect((await privateMedia(req(), env, async () => new Response(null, { status: 204 })))?.status).toBe(502)
  expect(get).not.toHaveBeenCalled()
})

it('reauthorizes storage exceptions and never retries a denial', async () => {
  get.mockRejectedValueOnce(new Error('simulated unavailable'))
  ;(requireAuth as jest.Mock).mockResolvedValueOnce({ ok: true, userId: data.userId })
    .mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 401 }) })
  expect((await privateMedia(req(), env, send))?.status).toBe(401)
  expect(requireAuth).toHaveBeenCalledTimes(2)
  expect(get).toHaveBeenCalledTimes(1)
  expect(serveLegacyTryOnMedia).not.toHaveBeenCalled()
})

it('checks binding metadata and never serves the wrong object', async () => {
  for (const change of [{ key: 'other' }, { size: 0 }, { size: 15 * 1024 * 1024 + 1 },
    { customMetadata: { 'visutry-key': 'other' } }, { httpMetadata: { contentType: 'text/html', cacheControl: 'private, no-store' } }]) {
    get.mockImplementationOnce(async key => ({ ...object(key), ...change }))
    expect((await privateMedia(req(), env, send))?.status).toBe(502)
  }
})

it('retains origin ownership on rollback, legacy storage, preview, missing binding and route fail-open', async () => {
  expect(publicTryOnShareResultPath(taskId)).toBe('/api/share/try-on/fixture1/result')
  expect(await privateMedia(new Request(origin + '/api/try-on/submit'), env, send)).toBeNull()
  expect((await privateMedia(req(), { ...env, ROUTER_ENV: 'staging' }, send))?.status).toBe(404)
  expect((await privateMedia(new Request(req(), { method: 'POST' }), env, send))?.status).toBe(405)
  expect((await privateMedia(req(), { ...env, TRYON_MEDIA: undefined }, send))?.status).toBe(200)
  for (const row of [{ ...data, resultImageUrl: 'legacy' }, { ...data, origin: 'STORE' }]) {
    ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValueOnce(row)
    expect((await privateMedia(req(), env, send))?.headers.get('x-visutry-media-source')).toBe('origin')
  }
  process.env.TRYON_EDGE_READS = 'off'
  expect(tryOnMediaPath(taskId, 'result')).toBe('/api/try-on/fixture1/media/result')
  expect((await direct(new NextRequest(req().url)))?.status).toBe(200)
  expect(get).not.toHaveBeenCalled()
})

it('keeps pre-update clients on their authenticated image path without catching original writes', async () => {
  for (const audience of ['owner', 'admin']) {
    const path = new URL(req(audience).url).pathname
    // Contract in already-open tabs: these are the exact checks used by old OptimizedImage.
    expect(path.startsWith('/api/try-on/') && path.includes('/media/')).toBe(true)
    const previous = '/api/private-try-on/' + audience + '/' + taskId + '/result'
    expect((await direct(new NextRequest(origin + previous))).status).toBe(200)
    expect(await privateMedia(new Request(origin + previous), env, send)).toBeNull()
  }
  for (const path of ['/api/try-on/submit', '/api/try-on/poll', '/api/try-on/history',
    '/api/try-on/fixture1/media/result', '/api/share/try-on/fixture1/result']) {
    expect(wwwWorkerRouteMatch(path, '')).toBeFalsy()
  }
})
