/** @jest-environment node */
import { tryOnSnapshot } from './fixtures/try-on-snapshot'

import worker from '../../cloudflare-router/app-host-worker'
import { classifyB4ProductionPublicSlice } from '../../cloudflare-router/b4-production-public-slice'
import { generateB4ProductionWorkerRoutes, wwwWorkerRouteMatch } from '../../cloudflare-router/b4-production-routes'
import { coreLandingPaths } from '../../cloudflare-router/core-landing-paths'
import { DISCOVERY_LOCALES, snapshotPaths, tryOnDocuments } from '../../cloudflare-router/discovery-documents'
import type { PublicHtmlOffloadCache } from '../../cloudflare-router/public-html-offload'

const site = 'https://www.visutry.com'
const revision = 'a'.repeat(40)
const edge = globalThis as typeof globalThis & { __VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__?: PublicHtmlOffloadCache }
const originalFetch = globalThis.fetch
const originalCache = edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__

function fixture(path: string, version = revision) {
  const locale = path.split('/')[1]
  const html = path.includes('/try-on/glasses') ? tryOnSnapshot(path) : `<html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}"><head>
    <link rel="canonical" href="${site}${path}">
    <link rel="alternate" hreflang="${locale}" href="${site}${path}">
    <link rel="alternate" hreflang="fr"><link rel="alternate" hreflang="x-default">
    <script type="application/ld+json">{}</script><script src="/_next/static/app.js"></script>
    </head><body><h1>${path}</h1></body></html>`
  const fetchAsset = jest.fn(async (request: Request) => {
    const pathname = new URL(request.url).pathname
    if (pathname === '/__discovery/blog-revision.txt') return new Response(revision)
    if (pathname !== '/__discovery/pages' + path + '.json') return new Response(null, { status: 404 })
    return Response.json({ revision: version, path, html })
  })
  const env = {
    ROUTER_ENV: 'production', VERCEL_ORIGIN: 'https://visutry.vercel.app',
    CF_VERSION_METADATA: { id: 'current', timestamp: '2026-01-01T00:00:00Z' },
    ASSETS: { fetch: fetchAsset },
  }
  const entries = new Map<string, Response>()
  edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__ = {
    match: async key => entries.get(key.url)?.clone(),
    put: async (key, response) => { entries.set(key.url, response) },
  }
  const upstream = jest.fn(async (request: Request) => {
    if (request.url.includes('/__blog-snapshots/')) return new Response(null, { status: 404 })
    return new Response('from Next', { headers: { 'content-type': 'text/html' } })
  })
  globalThis.fetch = upstream as typeof fetch
  const context = { waitUntil: jest.fn(), passThroughOnException: jest.fn() }
  const visit = (search = '', init?: RequestInit) => worker.fetch(new Request(site + path + search, init), env, context)
  return { html, visit, entries, upstream, fetchAsset }
}

beforeEach(() => { jest.spyOn(console, 'log').mockImplementation(() => undefined) })
afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalCache) edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__ = originalCache
  else delete edge.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__
  jest.restoreAllMocks()
})

it('serves three entry documents and two static application landings per locale without an origin read', async () => {
  const paths = coreLandingPaths(DISCOVERY_LOCALES)
  const routes = generateB4ProductionWorkerRoutes()
  expect(paths).toEqual(DISCOVERY_LOCALES.flatMap(code => [`/${code}`, `/${code}/face-analysis`, `/${code}/pricing`]))
  expect(paths).toHaveLength(27)
  expect([...tryOnDocuments]).toEqual(DISCOVERY_LOCALES.flatMap(code => [
    `/${code}/try-on/glasses`, `/${code}/try-on/glasses/compare`,
  ]))
  for (const path of [...paths, ...tryOnDocuments]) {
    expect(snapshotPaths.has(path)).toBe(true)
    expect(wwwWorkerRouteMatch(path, '', routes)?.pattern).toBe('www.visutry.com' + path)
    const { html, visit, upstream, fetchAsset } = fixture(path)
    for (const status of ['MISS', 'HIT']) {
      const response = await visit()
      expect(response.headers.get('x-visutry-edge-cache')).toBe(status)
      expect(response.headers.get('x-visutry-html-store')).toBe('cloudflare-assets')
      expect(response.headers.get('x-visutry-html-revision')).toBe(revision.slice(0, 12))
      expect(response.headers.has('set-cookie')).toBe(false)
      expect(await response.text()).toBe(html)
    }
    expect((await visit('', { method: 'HEAD' })).body).toBeNull()
    expect(fetchAsset).toHaveBeenCalledTimes(2)
    expect(upstream).not.toHaveBeenCalled()
  }
})

it.each(['/id', '/en/face-analysis', '/ar/pricing', ...tryOnDocuments])('never reuses warm %s HTML for session, tasks, checkout or Flight', async path => {
  const { visit, upstream, fetchAsset } = fixture(path)
  await visit()
  const variants: [string, RequestInit][] = [
    ['?taskId=test&unlock=success&session_id=example', {}],
    ['?checkout=cancel', {}],
    ['?_rsc=example', { headers: { rsc: '1' } }],
    ['', { headers: { cookie: 'next-auth.session-token=example' } }],
    ['', { headers: { authorization: 'Bearer example' } }],
    ['', { headers: { 'next-router-prefetch': '1' } }],
    ['', { headers: { 'next-action': 'example' }, method: 'POST' }],
  ]
  if (tryOnDocuments.has(path)) variants.push(
    ['?utm_source=ads', {}],
    ['?checkout=success&session_id=example', {}],
    ['?payment=error', {}],
    ['?photoId=example&resume=1', {}],
    ['', { headers: { cookie: '_ga=GA1.1.123.456' } }],
    ['', { headers: { 'x-draft-mode': '1' } }],
    ['', { headers: { 'next-router-state-tree': 'example' } }],
    ['', { headers: { 'accept': 'text/x-component' } }],
  )
  for (const [search, init] of variants) {
    const result = await visit(search, init)
    expect(result.headers.get('x-visutry-router-backend')).toBe('vercel')
    expect(result.headers.get('x-visutry-edge-cache')).toBe('BYPASS')
    expect(await result.text()).toBe('from Next')
    const request = upstream.mock.calls[upstream.mock.calls.length - 1][0]
    expect(request.url).toBe('https://visutry.vercel.app' + path + search)
    expect(request.method).toBe(init.method || 'GET')
    new Headers(init.headers).forEach((value, name) => expect(request.headers.get(name)).toBe(value))
  }
  expect(fetchAsset).toHaveBeenCalledTimes(2)
  expect(upstream).toHaveBeenCalledTimes(variants.length)
})

it.each(['/ja/pricing', '/id/try-on/glasses', '/en/try-on/glasses/compare'])('refuses stale %s assets and never caches unverified fallbacks or authenticated screens', async path => {
  const { entries, visit } = fixture(path, 'b'.repeat(40))
  const result = await visit()
  expect(await result.text()).toBe('from Next')
  expect(result.headers.get('x-visutry-edge-cache')).toBe('BYPASS')
  expect(entries.size).toBe(0)
  for (const path of ['/en/try-on', '/en/try-on/glasses/compare/history', '/en/dashboard', '/en/payments',
    '/en/cancel', '/en/success', '/api/auth/session', '/api/payment/create-session']) {
    expect(snapshotPaths.has(path)).toBe(false)
    expect(classifyB4ProductionPublicSlice(new Request(site + path)).backend).toBe('vercel')
  }
})
