/** @jest-environment node */

import worker from '../../cloudflare-router/app-host-worker'
import { acquisitionSnapshotRequest } from '../../cloudflare-router/acquisition-snapshot'
import { generateB4ProductionWorkerRoutes, wwwWorkerRouteMatch } from '../../cloudflare-router/b4-production-routes'
import { snapshotPaths } from '../../cloudflare-router/discovery-documents'
import type { PublicHtmlOffloadCache } from '../../cloudflare-router/public-html-offload'

const site = 'https://www.visutry.com'
const origin = 'https://visutry.vercel.app'
const path = '/en/glasses-guide/best-rectangle-glasses-for-round-face'
const query = '?utm_source=testNewsletter&utm_medium=email&utm_campaign=Spring%20Launch&utm_content=card-1&utm_term=petite+frame'
const cookie = '_ga=GA1.1.912345678.1712345678; _ga_AB12345678=GS2.1.s1712345678$o2$g1$t1712345690$j20$l0$h0'
const revision = 'a'.repeat(40)
const edge = globalThis as typeof globalThis & { __VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__?: PublicHtmlOffloadCache }
const originalCache = edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__
const originalFetch = globalThis.fetch
const context = { waitUntil: jest.fn(), passThroughOnException: jest.fn() }

function fixture(version = revision) {
  const assets = jest.fn(async (request: Request) => {
    if (request.url === site + '/__discovery/blog-revision.txt') return new Response(revision)
    const key = new URL(request.url).pathname.slice('/__discovery/pages'.length, -5)
    const locale = key.split('/')[1]
    const html = '<html lang="' + locale + '"><head><link rel="canonical" href="' + site + key + '">' +
      '<link hreflang="' + locale + '" href="' + site + key + '"><link hreflang="fr"><link hreflang="x-default">' +
      '<script type="application/ld+json">{}</script><script src="/_next/static/entry.js"></script></head><body>public</body></html>'
    return Response.json({ path: key, revision: version, html })
  })
  const upstream = jest.fn(async (_request: Request) => new Response('Next'))
  globalThis.fetch = upstream as typeof fetch
  const cache = { match: jest.fn(), put: jest.fn() }
  edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__ = cache
  const visit = (request: Request, stage = 'production') => worker.fetch(request, {
    ROUTER_ENV: stage, VERCEL_ORIGIN: origin, ASSETS: { fetch: assets },
  }, context)
  return { assets, upstream, cache, visit }
}

beforeEach(() => { jest.spyOn(console, 'log').mockImplementation(() => undefined) })
afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalCache) edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__ = originalCache
  else delete edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__
  jest.restoreAllMocks()
})

it('admits UTM only on already routed discovery families and GA-only visits on editorial documents', () => {
  const routes = generateB4ProductionWorkerRoutes()
  const patterns = new Set(routes.map(route => route.pattern))
  let utmPaths = 0
  let cookiePaths = 0
  for (const key of snapshotPaths) {
    const request = new Request(site + key + query, { headers: { cookie } })
    const variant = acquisitionSnapshotRequest(request)
    if (variant) {
      expect(patterns.has('www.visutry.com' + key.slice(0, key.lastIndexOf('/') + 1) + '*')).toBe(true)
      expect(variant.url).toBe(site + key)
      expect(variant.headers.has('cookie')).toBe(false)
      utmPaths++
    }
    const ga = acquisitionSnapshotRequest(new Request(site + key, { headers: { cookie } }))
    if (ga) {
      if (!variant) expect(patterns.has('www.visutry.com' + key)).toBe(true)
      cookiePaths++
    }
  }
  expect(utmPaths).toBe(396)
  expect(cookiePaths).toBe(639)
  expect(wwwWorkerRouteMatch(path, query, routes)?.pattern).toBe('www.visutry.com/en/glasses-guide/*')
  expect(wwwWorkerRouteMatch('/en', query, routes)).toBeNull()
  for (const key of ['/en/face-analysis', '/en/pricing', '/en/try-on/glasses', '/en/try-on/glasses/compare',
    '/en/business/pricing', '/en/store/akila', '/en/c/akila/spring', '/api/store/merchants/akila', '/sitemap.xml']) {
    expect(acquisitionSnapshotRequest(new Request(site + key, { headers: { cookie } }))).toBeNull()
  }
})

it('serves local snapshots without forwarding, logging or caching attribution data and preserves the client URL', async () => {
  const { assets, upstream, cache, visit } = fixture()
  for (const key of ['/id', '/ja/faq', '/fr/blog', path, '/ar/style/round-face', '/de/sunglasses-for/oval-face']) {
    const url = site + key + (key.split('/').length === 4 ? query : '')
    for (const method of ['GET', 'HEAD']) {
      const request = new Request(url, { method, headers: { cookie, accept: 'text/html' } })
      const response = await visit(request)
      expect(response.headers.get('x-visutry-edge-cache')).toBe('STATIC')
      expect(response.headers.get('x-visutry-html-store')).toBe('cloudflare-assets')
      expect(response.headers.get('cache-control')).toBe('private, no-store')
      expect(response.headers.has('set-cookie')).toBe(false)
      expect(response.headers.has('location')).toBe(false)
      expect(request.url).toBe(url)
      expect(request.headers.get('cookie')).toBe(cookie)
      if (method === 'GET') expect(await response.text()).toContain('rel="canonical" href="' + site + key + '"')
      else expect(response.body).toBeNull()
    }
  }
  expect((await visit(new Request(site + path + query))).headers.get('x-visutry-edge-cache')).toBe('STATIC')
  for (const [request] of assets.mock.calls) {
    expect(request.url).not.toContain('?')
    expect(Array.from(request.headers)).toHaveLength(0)
  }
  expect(upstream).not.toHaveBeenCalled()
  expect(cache.match).not.toHaveBeenCalled()
  expect(cache.put).not.toHaveBeenCalled()
  expect(JSON.stringify((console.log as jest.Mock).mock.calls)).not.toMatch(/testNewsletter|912345678|1712345678/)
})

it('retains full requests on bypass, including authentication, checkout, mixed cookies and unrecognized queries', async () => {
  const { assets, upstream, cache, visit } = fixture()
  const unsafe = [
    ...['next-auth.session-token=x', '__Secure-next-auth.session-token.0=x', 'merchant=x', 'unknown=x',
      '_ga=GA1.1.123.456', '_ga_X=unsafe', 'broken', '__prerender_bypass=x'].map(value =>
      new Request(site + path + query, { headers: { cookie: cookie + '; ' + value } })),
    ...['authorization', 'x-user-id', 'x-preview', 'x-draft-mode', 'rsc', 'next-router-prefetch', 'next-action',
      'next-url', 'next-router-state-tree', 'range', 'if-none-match'].map(name =>
      new Request(site + path + query, { headers: { cookie, [name]: '1' } })),
    ...['utm_source=', 'utm_source=a&utm_source=b', 'utm_source=a&session_id=1', 'utm_source=a&taskId=1',
      'utm_source=a&preview=1', 'utm_source=a&_rsc=1', 'utm_source=a&unlock=success', 'utm_source=a%26b', 'utm_source=a&',
      'utm_source=' + 'a'.repeat(129), 'utm_source=a&merchant=demo', 'utm_source=a&checkout=cancel'].map(search =>
      new Request(site + path + '?' + search, { headers: { cookie } })),
    new Request(site + path + query, { headers: { cookie, accept: 'text/x-component' } }),
    new Request(site + path + query, { headers: { cookie }, method: 'POST' }),
  ]
  for (const request of unsafe) {
    const response = await visit(request)
    expect(await response.text()).toBe('Next')
    const sent = upstream.mock.calls[upstream.mock.calls.length - 1][0]
    expect(sent.url).toBe(request.url.replace(site, origin))
    expect(sent.method).toBe(request.method)
    request.headers.forEach((value, name) => expect(sent.headers.get(name)).toBe(value))
  }
  expect(await (await visit(new Request(site + path + query), 'staging')).text()).toBe('Next')
  expect(assets).not.toHaveBeenCalled()
  expect(cache.match).not.toHaveBeenCalled()
  expect(cache.put).not.toHaveBeenCalled()
})

it('falls back once with original attribution if the local release is unavailable or stale', async () => {
  const { visit, upstream, cache, assets } = fixture('b'.repeat(40))
  assets.mockRejectedValueOnce(new Error('assets unavailable'))
  for (const method of ['GET', 'HEAD']) {
    const request = new Request(site + path + query, { method, headers: { cookie } })
    const response = await visit(request)
    expect(response.headers.get('x-visutry-edge-cache')).toBe('BYPASS')
    const sent = upstream.mock.calls[upstream.mock.calls.length - 1][0]
    expect(sent.url).toBe(origin + path + query)
    expect(sent.method).toBe(method)
    expect(sent.headers.get('cookie')).toBe(cookie)
  }
  expect(upstream).toHaveBeenCalledTimes(2)
  expect(cache.match).not.toHaveBeenCalled()
  expect(cache.put).not.toHaveBeenCalled()
})
