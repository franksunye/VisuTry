/** @jest-environment node */

import { NextRequest } from 'next/server'
import worker from '../../cloudflare-router/app-host-worker'
import { publicCatalogRequest } from '../../cloudflare-router/public-merchant-catalog'
import { purgePublicHtmlTags } from '@/lib/cloudflare-public-html-purge'
import { withPublicDiscoveryInvalidation } from '@/modules/store/application/public-discovery-invalidation'
import { GET } from '@/app/api/store/merchants/[slug]/route'
import { getPublicMerchantProfile } from '@/modules/store/application/get-public-merchant'
import { publicCampaignEdgeCacheTag, publicStoreEdgeCacheTag } from '@/modules/store/application/public-edge-contract'
import { MERCHANT_CATALOG_KEY, MERCHANT_CATALOG_UNTIL } from '@/modules/store/application/public-catalog-contract'

jest.mock('next/cache', () => ({ revalidatePath: jest.fn(), revalidateTag: jest.fn() }))
jest.mock('@/i18n', () => ({ locales: ['en'] }))
jest.mock('@/lib/cloudflare-public-html-purge', () => ({ purgePublicHtmlTags: jest.fn() }))
jest.mock('@/modules/store/application/public-read-runtime', () => ({ createPublicStoreReadRuntime: () => ({}) }))
jest.mock('@/modules/store/application/get-public-merchant', () => ({ getPublicMerchantProfile: jest.fn() }))
jest.mock('@/modules/store/application/http-error', () => ({
  storeErrorResponse: () => new Response('Unavailable', { status: 404 }),
}))

const profile = jest.mocked(getPublicMerchantProfile)
const base = 'https://www.visutry.com/api/store/merchants/'
const originalFetch = globalThis.fetch
const originalCaches = Object.getOwnPropertyDescriptor(globalThis, 'caches')
const entries = new Map<string, Response>()
const edgeCache = {
  match: jest.fn(async (key: Request) => entries.get(key.url)?.clone()),
  put: jest.fn(async (key: Request, response: Response) => { entries.set(key.url, response) }),
}
const env = {
  ROUTER_ENV: 'production',
  VERCEL_ORIGIN: 'https://visutry.vercel.app',
  ASSETS: { fetch: jest.fn() },
}
const pending: Promise<unknown>[] = []
const context = {
  waitUntil: (promise: Promise<unknown>) => pending.push(promise),
  passThroughOnException: jest.fn(),
}
const origin = jest.fn(async (input: Request): Promise<Response> => {
  const slug = new URL(input.url).pathname.split('/').pop()!
  return GET(new NextRequest(input.url, { headers: input.headers }), { params: { slug } })
})

async function read(path: string, init?: RequestInit, runtime = env) {
  const response = await worker.fetch(new Request(base + path, init), runtime, context)
  await Promise.all(pending.splice(0))
  return response
}

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: edgeCache } })
  globalThis.fetch = origin as typeof fetch
  profile.mockImplementation(async ({ slug, experienceSlug, includeCatalogFrames }) => ({
    status: 'ACTIVE', slug,
    experience: { type: experienceSlug ? 'CAMPAIGN' : 'STORE', slug: experienceSlug || 'main' },
    ...(includeCatalogFrames ? { catalogFrames: [{ id: slug + '/' + (experienceSlug || 'store') }] } : {}),
  } as Awaited<ReturnType<typeof getPublicMerchantProfile>>))
})

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalCaches) Object.defineProperty(globalThis, 'caches', originalCaches)
  else Reflect.deleteProperty(globalThis, 'caches')
  entries.clear()
  jest.restoreAllMocks()
  jest.clearAllMocks()
})

test('real public handler and Worker isolate tenant, campaign and full catalog with stable query ordering', async () => {
  for (const slug of ['luna', 'sol']) {
    for (const variant of ['', '?includeCatalogFrames=1', '?experienceSlug=launch', '?experienceSlug=launch&includeCatalogFrames=1']) {
      const first = await read(slug + variant, { headers: { 'x-forwarded-test': 'ignored' } })
      const second = await read(slug + variant.replace('experienceSlug=launch&includeCatalogFrames=1', 'includeCatalogFrames=1&experienceSlug=launch'))
      expect(first.headers.get('x-visutry-catalog-cache')).toBe('MISS')
      expect(second.headers.get('x-visutry-catalog-cache')).toBe('HIT')
      expect(second.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate')
      for (const header of ['cache-tag', MERCHANT_CATALOG_KEY, MERCHANT_CATALOG_UNTIL]) {
        expect(second.headers.has(header)).toBe(false)
      }
      const data = (await second.json()).data
      expect(data).toEqual((await first.json()).data)
      expect(data.slug).toBe(slug)
      expect(data.experience.slug).toBe(variant.includes('launch') ? 'launch' : 'main')
      expect(Array.isArray(data.catalogFrames)).toBe(variant.includes('includeCatalogFrames'))
    }
  }
  expect(profile).toHaveBeenCalledTimes(8)
  expect(entries.size).toBe(8)
  expect(origin.mock.calls[0][0].headers.has('x-forwarded-test')).toBe(false)
  expect(entries.get(base + 'sol?experienceSlug=launch')?.headers.get('cache-tag'))
    .toBe([publicStoreEdgeCacheTag('sol'), publicCampaignEdgeCacheTag('sol', 'launch')].join(','))
  expect(entries.get(base + 'luna')?.headers.get('cache-tag')).toBe(publicStoreEdgeCacheTag('luna'))
})

test.each([
  'luna/', 'luna/preview', 'Luna', 'luna?preview=1', 'luna?token=x', 'luna?_rsc=x',
  'luna?experienceSlug=one&experienceSlug=two', 'luna?includeCatalogFrames=1&includeCatalogFrames=1',
  'luna?includeCatalogFrames=true', 'luna?experienceSlug=', 'luna?experienceSlug=f%2Fg',
])('non-public variant %s never reads or writes shared cache', async path => {
  expect((await read(path)).headers.get('x-visutry-router-backend')).toBe('vercel')
  expect(edgeCache.match).not.toHaveBeenCalled()
  expect(entries.size).toBe(0)
})

test.each(['cookie', 'authorization', 'x-preview', 'range', 'rsc', 'if-none-match', 'x-user-id', 'pragma', 'cache-control'])(
  'bypasses an already cached entry for %s requests', async header => {
    await read('luna')
    const result = await read('luna', { headers: { [header]: 'no-cache' } })
    expect(result.headers.get('x-visutry-router-backend')).toBe('vercel')
    expect(origin.mock.calls[1][0].headers.get(header)).toBe('no-cache')
    expect(edgeCache.put).toHaveBeenCalledTimes(1)
  })

test('staging, alternate hosts and other methods remain outside the shared read', async () => {
  expect(publicCatalogRequest(new Request(base.replace('www.', 'staging.') + 'luna'))).toBeNull()
  expect(publicCatalogRequest(new Request(base + 'luna', { method: 'POST' }))).toBeNull()
  expect(publicCatalogRequest(new Request(base + 'luna', { method: 'HEAD' }))).toBeNull()
  expect((await read('luna', {}, { ...env, ROUTER_ENV: 'staging' })).headers.get('x-visutry-router-backend')).toBe('vercel')
  expect(edgeCache.match).not.toHaveBeenCalled()
})

test('a foreign cache value or expired copy cannot suppress a fresh removal or 404', async () => {
  await read('luna')
  entries.set(base + 'sol', entries.get(base + 'luna')!)
  expect((await (await read('sol')).json()).data.slug).toBe('sol')
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000)
  profile.mockRejectedValueOnce(new Error('archived'))
  expect((await read('luna')).status).toBe(404)
  expect(edgeCache.put).toHaveBeenCalledTimes(2)
  expect((await read('luna')).headers.get('x-visutry-catalog-cache')).toBe('MISS')
})

test('does not cache a mismatched merchant, an older deployment or a non-public response', async () => {
  profile.mockResolvedValueOnce({ slug: 'other', status: 'ACTIVE', experience: { type: 'STORE' } } as Awaited<ReturnType<typeof getPublicMerchantProfile>>)
  expect((await read('luna')).headers.get('x-visutry-catalog-cache')).toBe('BYPASS')
  for (const extra of [{ 'set-cookie': 'private=1' }, { vary: 'Cookie' }, { 'cache-control': 'private' },
    { [MERCHANT_CATALOG_KEY]: '' }, { 'content-type': 'text/html' }, { 'x-vercel-cache': 'STALE' }]) {
    const headers = new Headers({
      [MERCHANT_CATALOG_KEY]: 'v1/luna//0', [MERCHANT_CATALOG_UNTIL]: String(Date.now() + 50_000),
      'cache-control': 'public', 'content-type': 'application/json',
    })
    Object.entries(extra).forEach(([name, value]) => headers.set(name, value))
    origin.mockResolvedValueOnce(new Response('{}', { headers }))
    expect((await read('luna')).headers.get('x-visutry-catalog-cache')).toBe('BYPASS')
  }
  expect(entries.size).toBe(0)
})

test('cache outages and origin failures do not reuse stale data', async () => {
  edgeCache.match.mockRejectedValueOnce(new Error('cache unavailable'))
  expect((await read('luna')).headers.get('x-visutry-catalog-cache')).toBe('BYPASS')
  edgeCache.put.mockRejectedValueOnce(new Error('full'))
  expect((await read('luna')).status).toBe(200)
  origin.mockRejectedValueOnce(new Error('offline'))
  expect((await read('luna')).status).toBe(502)
  expect(entries.size).toBe(0)
})

test('existing publication purge removes old/new campaign and both Store variants for only the affected merchant', async () => {
  jest.mocked(purgePublicHtmlTags).mockImplementation(async tags => {
    for (const [url, response] of entries) {
      if (response.headers.get('cache-tag')?.split(',').some(tag => tags.includes(tag))) entries.delete(url)
    }
    return { attempted: true, success: true, urlCount: 0, tagCount: tags.length }
  })
  for (const query of ['', '?includeCatalogFrames=1', '?experienceSlug=old', '?experienceSlug=new&includeCatalogFrames=1']) {
    await read('luna' + query)
    await read('sol' + query)
  }
  await withPublicDiscoveryInvalidation({
    target: { kind: 'experience', merchantSlug: 'luna', experienceSlug: 'old' },
    mutation: async () => ({ slug: 'new' }),
  })
  expect(entries.size).toBe(6)
  expect(entries.has(base + 'luna?experienceSlug=old')).toBe(false)
  expect(entries.has(base + 'luna?experienceSlug=new&includeCatalogFrames=1')).toBe(false)
  await withPublicDiscoveryInvalidation({
    target: { kind: 'catalog', merchantSlug: 'luna' },
    mutation: async () => ({ archived: true }),
  })
  expect(entries.size).toBe(4)
  expect([...entries.keys()].every(key => key.startsWith(base + 'sol'))).toBe(true)
  await withPublicDiscoveryInvalidation({
    target: { kind: 'merchant', merchantSlug: 'sol' },
    mutation: async () => ({ status: 'SUSPENDED' }),
  })
  expect(entries.size).toBe(0)
})
