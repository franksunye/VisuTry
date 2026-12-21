/** @jest-environment node */

import { B4_LOCALES, classifyB4ProductionPublicSlice as classify } from '../../cloudflare-router/b4-production-public-slice'
import { discoveryPolicy, STATIC_MAPS, DISCOVERY_TAG } from '../../cloudflare-router/discovery-documents'
import { handlePublicHtmlOffload } from '../../cloudflare-router/public-html-offload'
import { COMBINATION_SEARCH_PAGE_SLUGS } from '../../src/config/search-combination-pages'
import { publicImageLoader } from '../../src/lib/public-image-loader'

const editorial = ['/en/blog', '/fr/blog/eyewear-trends-2026-glasses-sunglasses', '/en/hairstyles-for/round-face', '/en/sunglasses-for/oval-face', '/en/face-shapes/oval']
const site = 'https://www.visutry.com'
const guide = '/en/glasses-guide/best-rectangle-glasses-for-round-face'
const req = (path: string, headers: Record<string, string> = {}) => new Request(site + path, { headers })

describe('public discovery delivery', () => {
  it('matches only canonical generated guides, styles and static maps', () => {
    for (const locale of B4_LOCALES) {
      for (const slug of COMBINATION_SEARCH_PAGE_SLUGS) {
        expect(classify(req(`/${locale}/glasses-guide/${slug}`)).backend).toBe('cloudflare')
      }
      expect(classify(req(`/${locale}/style/round-face`)).backend).toBe('cloudflare')
    }
    for (const path of editorial) expect(classify(req(path)).backend).toBe('cloudflare')
    for (const path of [...STATIC_MAPS]) {
      expect(classify(req(path))).toMatchObject({ backend: 'cloudflare', cacheClass: 'static-sitemap', invocation: 'worker' })
    }
    for (const path of ['/sitemaps/dynamic.xml', '/sitemaps/other.xml', '/en/style/long-face',
      '/en/blog/draft', '/en/blog/tag/foo', '/fr/face-shapes/oval', '/en/sunglasses-for/unknown',
      '/de/hairstyles-for/round-face', '/en/blog?preview=1', '/en/blog/',
      '/en/glasses-guide/unknown', '/zh/style/round-face', guide + '/more', guide + '/',
      guide + '?utm_source=test', guide + '?_rsc=1', '/en/style-explorer', '/api/auth/session']) {
      expect(classify(req(path)).backend).toBe('vercel')
    }
  })

  it('bypasses sensitive and partial requests', () => {
    for (const path of [guide, ...editorial, ...STATIC_MAPS]) {
      for (const header of ['cookie', 'authorization', 'x-preview', 'rsc', 'next-router-state-tree',
        'next-router-prefetch', 'range', 'if-none-match', 'next-action', 'x-draft-mode']) {
        expect(classify(req(path, { [header]: '1' })).backend).toBe('vercel')
      }
      expect(classify(req(path, { accept: 'text/x-component' })).backend).toBe('vercel')
      expect(classify(new Request(site + path, { method: 'POST' })).backend).toBe('vercel')
    }
  })

  it.each([guide, ...editorial, ...STATIC_MAPS])('preserves bytes, SEO headers and HEAD on a hit for %s', async path => {
    const xml = path.endsWith('.xml')
    const body = xml ? '<urlset><url><loc>https://www.visutry.com/en</loc></url></urlset>'
      : '<html><link rel="canonical" href="' + site + path + '"><script type="application/ld+json">{}</script></html>'
    const fetchOrigin = jest.fn(async () => new Response(body, {
      headers: { 'content-type': xml ? 'application/xml' : 'text/html', etag: '"release"', vary: 'RSC, Next-Router-State-Tree, Accept-Encoding' },
    }))
    const entries = new Map<string, Response>()
    const cache = {
      match: async (key: Request) => entries.get(key.url)?.clone(),
      put: async (key: Request, value: Response) => { entries.set(key.url, value) },
    }
    const run = (method: string) => handlePublicHtmlOffload(new Request(site + path, { method }),
      { cache, fetchOrigin }, discoveryPolicy(xml ? 'xml' : 'html'))
    const first = await run('GET')
    expect(first.status).toBe('MISS')
    expect(entries.get(site + path)?.headers.get('cache-tag')).toBe(DISCOVERY_TAG)
    const second = await run('GET')
    expect(second.status).toBe('HIT')
    expect(await first.response.text()).toBe(body)
    expect(await second.response.text()).toBe(body)
    expect(second.response.headers.get('etag')).toBe('"release"')
    expect(second.response.headers.has('cache-tag')).toBe(false)
    expect((await run('HEAD')).response.body).toBeNull()
    expect(fetchOrigin).toHaveBeenCalledTimes(1)
  })

  it('isolates static XML by release, drops early fills and keeps HTML and downstream TTLs unchanged', () => {
    const map = req('/sitemaps/blog.xml')
    const stable = { id: 'A', timestamp: '2020-01-01T00:00:00Z' }
    const fresh = { ...stable, timestamp: new Date().toISOString() }
    const old = discoveryPolicy('xml', stable)
    expect(old.storageTtlSeconds).toBe(21600)
    expect(old.ttlSeconds).toBe(3600)
    expect(old.cacheKey(map).url).not.toBe(discoveryPolicy('xml', { ...stable, id: 'B' }).cacheKey(map).url)
    expect(old.cacheKey(map).url).not.toBe(discoveryPolicy('xml', fresh).cacheKey(map).url)
    expect(old.cacheTag?.(map)).toBe(DISCOVERY_TAG)
    expect(discoveryPolicy('xml', fresh).storageTtlSeconds).toBe(3600)
    expect(discoveryPolicy('xml').storageTtlSeconds).toBe(3600)
    expect(discoveryPolicy('html', stable).storageTtlSeconds).toBe(3600)
    expect(discoveryPolicy('html', stable).cacheKey(req(guide)).url).toBe(site + guide)
  })

  it('never stores errors, redirects, private responses, Flight or HTML challenges on XML paths', () => {
    for (const kind of ['html', 'xml'] as const) {
      const usable = discoveryPolicy(kind).isCacheable!
      for (const status of [206, 301, 304, 401, 403, 404, 429, 500]) {
        expect(usable(new Response(null, { status }))).toBe(false)
      }
      const unsafe: Record<string, string>[] = [
        { 'set-cookie': 'id=private' }, { 'cache-control': 'no-store' }, { 'cdn-cache-control': 'private' },
        { vary: 'Cookie' }, { vary: 'User-Agent' }, { 'x-robots-tag': 'noindex' },
        { 'content-type': 'text/x-component' }, { location: '/login' },
      ]
      for (const headers of unsafe) {
        expect(usable(new Response(null, { headers: { 'content-type': kind === 'xml' ? 'application/xml' : 'text/html', ...headers } }))).toBe(false)
      }
    }
    expect(discoveryPolicy('xml').isCacheable!(new Response('<html/>', { headers: { 'content-type': 'text/html' } }))).toBe(false)
  })

  it('only serves existing static variants and retains original URLs otherwise', () => {
    const src = '/blog-covers/sample.webp'
    const index = { [src]: { id: 'example', variants: [128, 384] } }
    const loader = publicImageLoader(index, src)!
    expect(loader({ width: 128 })).toBe('/public-media/example-128.webp')
    expect(loader({ width: 1920 })).toBe(src)
    for (const other of [src + '?private=1', '/api/try-on/1/media/result', 'https://example.org/pic.webp', '/_next/static/file.png']) {
      expect(publicImageLoader(index, other)).toBeUndefined()
    }
  })
})
