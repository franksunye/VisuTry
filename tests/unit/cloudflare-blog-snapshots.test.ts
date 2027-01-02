/** @jest-environment node */
import { tryOnSnapshot } from './fixtures/try-on-snapshot'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { businessDocuments } from '../../cloudflare-router/business-public-documents'
import { discoverySnapshot, validSnapshotHtml } from '../../cloudflare-router/blog-snapshots'
import { stageDiscoverySnapshots } from '../../scripts/public-blog-snapshots'
import { discoveryPolicy, snapshotPaths, discoveryKind, DISCOVERY_LOCALES } from '../../cloudflare-router/discovery-documents'
import { handlePublicHtmlOffload } from '../../cloudflare-router/public-html-offload'

const rev = 'a'.repeat(40)
const origin = 'https://www.visutry.com'
const assets = { fetch: async () => new Response(rev) }
const object = (payload: string) => new Response(payload, {
  headers: { 'content-type': 'application/json', 'x-robots-tag': 'noindex, nofollow' },
})
const markup = (path: string) => path.includes('/try-on/glasses') ? tryOnSnapshot(path) : businessDocuments.has(path)
  ? '<html lang="en"><head><title>Business</title><link rel="canonical" href="' + origin + path + '">' +
    '<meta property="og:url" content="' + origin + path + '"><meta name="robots" content="index, follow">' +
    '<meta name="description" content="Shop"><meta name="twitter:title" content="Store">' +
    '<script src="/_next/static/a.js"></script></head><body><h1>Store</h1></body></html>'
  : '<html lang="' + path.split('/')[1] + '"><head><link rel="canonical" href="' +
  origin + path + '"><link rel="alternate" hreflang="' + path.split('/')[1] + '" href="' + origin + path + '">' +
  '<link rel="alternate" hreflang="x-default"><link rel="alternate" hreflang="fr">' +
  '<script type="application/ld+json">{}</script>' +
  '<script src="/_next/static/a.js"></script></head><body>Article</body></html>'

it('moves only immutable canonical pages from the same Next release through the edge', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-'))
  const routes: Record<string, { initialRevalidateSeconds: number | false }> = {}
  try {
    expect(snapshotPaths.size).toBe(719)
    for (const path of snapshotPaths) {
      expect(discoveryKind(path, DISCOVERY_LOCALES)).toBe('html')
      routes[path] = { initialRevalidateSeconds: false }
      const base = join(dir, '.next/server/app', path)
      mkdirSync(base, { recursive: true })
      writeFileSync(base + '.html', markup(path))
      writeFileSync(base + '.meta', '{}')
    }
    const manifest = join(dir, '.next/prerender-manifest.json')
    writeFileSync(manifest, JSON.stringify({ routes }))
    expect(stageDiscoverySnapshots(dir, rev)).toBe(snapshotPaths.size)
    for (const path of snapshotPaths) {
      const request = new Request(origin + path)
      const snapshot = await discoverySnapshot(request, assets, async name => object(readFileSync(join(dir, 'public', name), 'utf8')))
      expect(snapshot?.headers.has('x-robots-tag')).toBe(false)
      expect(snapshot?.headers.get('x-visutry-html-source')).toBe('next-static')
      expect(await snapshot?.clone().text()).toBe(markup(path))
      const policy = discoveryPolicy('html', { id: 'A', timestamp: '2020-01-01' }, path)
      expect(policy.cacheKey(request).url).toContain('worker=A-stable')
      expect(policy.storageTtlSeconds).toBe(path.includes('/glasses-guide/') ? 21600 : 3600)
      expect(policy.cacheKey(request).url).not.toBe(discoveryPolicy('html', { id: 'B', timestamp: '2020-01-01' }, path).cacheKey(request).url)
      const entries = new Map<string, Response>()
      const cache = {
        match: async (key: Request) => entries.get(key.url)?.clone(),
        put: async (key: Request, value: Response) => { entries.set(key.url, value) },
      }
      const runtime = { cache, fetchOrigin: jest.fn(async () => snapshot!) }
      expect((await handlePublicHtmlOffload(request, runtime, policy)).status).toBe('MISS')
      const hit = await handlePublicHtmlOffload(request, runtime, policy)
      expect(hit.status).toBe('HIT')
      expect(await hit.response.text()).toBe(markup(path))
      expect((await handlePublicHtmlOffload(new Request(request.url, { method: 'HEAD' }), runtime, policy)).response.body).toBeNull()
      expect(runtime.fetchOrigin).toHaveBeenCalledTimes(1)
    }
    routes['/en/blog'].initialRevalidateSeconds = 60
    writeFileSync(manifest, JSON.stringify({ routes }))
    writeFileSync(join(dir, '.next/server/app/fr/blog.meta'), '{"headers":{"set-cookie":"test"}}')
    expect(stageDiscoverySnapshots(dir, rev)).toBe(snapshotPaths.size - 2)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('fails open to the canonical handler on mismatches and does not access objects on bypass', async () => {
  const path = '/en/blog'
  const url = origin + path
  const request = new Request(url)
  const fetchObject = jest.fn(async () => object('{}'))
  for (const req of [new Request(url + '?x=1'), new Request(url + '/draft'), new Request(origin + '/en?preview=1'),
    ...['cookie', 'authorization', 'rsc', 'next-router-prefetch', 'range', 'if-none-match'].map(
      name => new Request(url, { headers: { [name]: '1' } }))]) {
    expect(await discoverySnapshot(req, assets, fetchObject)).toBeNull()
  }
  expect(fetchObject).not.toHaveBeenCalled()
  const data = { revision: rev, path, html: markup(path) }
  for (const change of [{ revision: 'b'.repeat(40) }, { path: '/fr/blog' }, { html: markup('/fr/blog') },
    { html: markup(path).replace('<head>', '<head><meta name="robots" content="noindex">') }]) {
    expect(await discoverySnapshot(request, assets, async () => object(JSON.stringify({ ...data, ...change })))).toBeNull()
  }
  expect(await discoverySnapshot(request, assets, async () => new Response('gone', { status: 404 }))).toBeNull()
  expect(await discoverySnapshot(request, assets, async () => { throw new Error('offline') })).toBeNull()
})

it('checks the published language contract without adding translations to English-only pages', () => {
  for (const path of ['/en/face-shapes/oval', '/en/hairstyles-for/round-face', '/en/blog/rayban-glasses-virtual-tryon-guide']) {
    expect(validSnapshotHtml(path, markup(path).replace('hreflang="fr"', ''))).toBe(true)
  }
  for (const marker of ['hreflang="en"', 'hreflang="fr"', 'hreflang="x-default"', 'application/ld+json']) {
    expect(validSnapshotHtml('/en/blog', markup('/en/blog').replace(marker, ''))).toBe(false)
  }
})

it('does not cache the canonical fallback for a newly admitted article', async () => {
  const path = '/en/blog/acetate-vs-plastic-eyeglass-frames-guide'
  const policy = discoveryPolicy('html', { id: 'prod', timestamp: '2020-01-01' }, path)
  const cache = { match: async () => undefined, put: jest.fn() }
  const runtime = { cache, fetchOrigin: async () => new Response(markup(path), {
    headers: { 'content-type': 'text/html' },
  }) }
  expect((await handlePublicHtmlOffload(new Request(origin + path), runtime, policy)).status).toBe('BYPASS')
  expect(cache.put).not.toHaveBeenCalled()
})

it('transfers the exact Next release and serves every cold document without a runtime origin fetch', async () => {
  const { importDiscovery } = await import('../../scripts/discovery-transfer')
  const dir = mkdtempSync(join(tmpdir(), 'offline-discovery-'))
  const output = join(dir, 'assets')
  try {
    const routes: Record<string, { initialRevalidateSeconds: false }> = {}
    for (const path of snapshotPaths) {
      routes[path] = { initialRevalidateSeconds: false }
      const file = join(dir, '.next/server/app', path)
      mkdirSync(join(file, '..'), { recursive: true })
      writeFileSync(file + '.html', markup(path))
      writeFileSync(file + '.meta', '{}')
    }
    writeFileSync(join(dir, '.next/prerender-manifest.json'), JSON.stringify({ routes }))
    expect(stageDiscoverySnapshots(dir, rev)).toBe(snapshotPaths.size)
    const send = jest.fn(async (req: Request) => {
      const url = new URL(req.url)
      expect(url.origin).toBe('https://visutry.vercel.app')
      expect(url.pathname).toMatch(/^\/__blog-snapshots\/(discovery-v1|batch-[a-f0-9]{64})\.json$/)
      expect(Array.from(req.headers.keys())).toEqual(['accept'])
      return object(readFileSync(join(dir, 'public', url.pathname), 'utf8'))
    })
    expect(await importDiscovery(output, rev, send)).toBe(snapshotPaths.size)
    expect(send).toHaveBeenCalledTimes(2 + Math.ceil(snapshotPaths.size / 16))
    const remote = jest.fn(async () => new Response(null, { status: 404 }))
    const local = { fetch: async (req: Request) => {
      expect(Array.from(req.headers.keys())).toEqual([])
      const path = new URL(req.url).pathname
      return path === '/__discovery/blog-revision.txt' ? new Response(rev)
        : object(readFileSync(join(output, path), 'utf8'))
    } }
    for (const path of snapshotPaths) {
      const response = await discoverySnapshot(new Request(origin + path), local, remote)
      expect(response?.headers.get('x-visutry-html-store')).toBe('cloudflare-assets')
      expect(response?.headers.get('x-visutry-html-revision')).toBe(rev.slice(0, 12))
      expect(response?.headers.has('x-robots-tag')).toBe(false)
      expect(await response?.text()).toBe(markup(path))
    }
    expect(remote).not.toHaveBeenCalled()
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('rejects mixed revisions, incomplete packs, unknown paths and corrupt content without publishing partial files', async () => {
  const { existsSync } = await import('node:fs')
  const { importDiscovery } = await import('../../scripts/discovery-transfer')
  const dir = mkdtempSync(join(tmpdir(), 'offline-mixed-'))
  const path = '/en/blog'
  const output = join(dir, 'assets')
  try {
    const base = join(dir, '.next/server/app', path)
    mkdirSync(join(base, '..'), { recursive: true })
    writeFileSync(base + '.html', markup(path))
    writeFileSync(base + '.meta', '{}')
    writeFileSync(join(dir, '.next/prerender-manifest.json'), JSON.stringify({
      routes: { [path]: { initialRevalidateSeconds: false } },
    }))
    expect(stageDiscoverySnapshots(dir, rev)).toBe(1)
    const local = (r: Request) => readFileSync(join(dir, 'public', new URL(r.url).pathname), 'utf8')
    for (const scenario of ['stale', 'changed', 'unknown', 'corrupt', 'missing', 'private', 'redirect']) {
      let calls = 0
      await expect(importDiscovery(output, rev, async req => {
        calls++
        if (scenario === 'stale' || (scenario === 'changed' && calls === 3)) return object('{}')
        if (scenario === 'unknown') return object(JSON.stringify({ ...JSON.parse(local(req)), paths: ['/en/dashboard'] }))
        if (scenario === 'corrupt' && calls === 2) return object('"AAAA"')
        if (scenario === 'missing' && calls === 2) return new Response(null, { status: 404 })
        if (scenario === 'redirect') return Response.redirect('https://example.test/')
        const res = object(local(req))
        if (scenario === 'private') res.headers.set('set-cookie', 'test=1')
        return res
      })).rejects.toThrow()
      expect(existsSync(join(output, '__discovery/pages'))).toBe(false)
      expect(existsSync(join(dir, 'pending-discovery'))).toBe(false)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('never serves stale local data or visits either store for ineligible requests', async () => {
  const path = '/en/face-shape-detector'
  const page = { revision: rev, path, html: markup(path) }
  const remote = jest.fn(async () => object(JSON.stringify(page)))
  const stale = jest.fn(async (req: Request) => req.url.endsWith('.txt') ? new Response(rev)
    : object(JSON.stringify({ ...page, revision: 'b'.repeat(40) })))
  for (const key of ['if-none-match', 'authorization', 'range', 'cookie', 'rsc', 'x-draft-mode', 'next-action']) {
    expect(await discoverySnapshot(new Request(origin + path, { headers: { [key]: 'test' } }),
      { fetch: stale }, remote)).toBeNull()
  }
  expect(stale).not.toHaveBeenCalled()
  expect(remote).not.toHaveBeenCalled()
  const response = await discoverySnapshot(new Request(origin + path), { fetch: stale }, remote)
  expect(response?.headers.get('x-visutry-html-store')).toBe('vercel-static')
  expect(await response?.text()).toBe(markup(path))
  expect(remote).toHaveBeenCalledTimes(1)
})

it('serves published multilingual hubs only with canonical metadata and validated immutable assets', async () => {
  const unverified = new Response('<html>origin</html>', { headers: { 'content-type': 'text/html' } })
  for (const locale of DISCOVERY_LOCALES) {
    for (const slug of ['faq', 'glasses-guide', 'sunglasses-for-face-shape', 'compare-glasses-frames',
      'what-glasses-suit-my-face', 'virtual-glasses-try-on', 'ai-glasses-advisor', 'blog/how-to-choose-glasses-for-your-face']) {
      const path = '/' + locale + '/' + slug
      expect(snapshotPaths.has(path)).toBe(true)
      expect(validSnapshotHtml(path, markup(path))).toBe(true)
      expect(validSnapshotHtml(path, markup(path).replace('rel="canonical"', 'rel="other"'))).toBe(false)
      expect(discoveryKind(path + '/draft', DISCOVERY_LOCALES)).toBeNull()
      const legacy = locale === 'en' && ['what-glasses-suit-my-face', 'virtual-glasses-try-on', 'ai-glasses-advisor'].includes(slug)
      expect(discoveryPolicy('html', undefined, path).isCacheable!(unverified)).toBe(legacy)
      const storage = { fetch: jest.fn() }
      const remote = jest.fn()
      for (const req of [
        new Request(origin + path + '?utm_source=ads'),
        new Request(origin + path, { headers: { cookie: 'test=1' } }),
        new Request(origin + path, { headers: { rsc: '1' } }),
      ]) expect(await discoverySnapshot(req, storage, remote)).toBeNull()
      expect(storage.fetch).not.toHaveBeenCalled()
      expect(remote).not.toHaveBeenCalled()
    }
  }
})

it('admits only English curated brands and face hubs, with no invented translations', () => {
  for (const slug of ['face-shapes', 'face-shape-measurement', 'hairstyles-for-face-shape', 'brand/warby-parker', 'brand/gentle-monster']) {
    const path = '/en/' + slug
    expect(validSnapshotHtml(path, markup(path).replace('hreflang="fr"', ''))).toBe(true)
    for (const locale of DISCOVERY_LOCALES.filter(language => language !== 'en')) {
      expect(discoveryKind('/' + locale + '/' + slug, DISCOVERY_LOCALES)).toBeNull()
    }
  }
  expect(discoveryKind('/en/brand/unknown', DISCOVERY_LOCALES)).toBeNull()
})

it('keeps Business marketing snapshots separate from consumer SEO and merchant sessions', async () => {
  expect(businessDocuments.size).toBe(17)
  const storage = { fetch: jest.fn() }
  const remote = jest.fn()
  for (const path of businessDocuments) {
    const html = markup(path)
    expect(validSnapshotHtml(path, html)).toBe(true)
    for (const marker of ['<title>', 'canonical', 'description', 'og:url', 'twitter:title', '<h1>']) {
      expect(validSnapshotHtml(path, html.replace(marker, 'removed'))).toBe(false)
    }
    expect(validSnapshotHtml(path, html.replace('index, follow', 'noindex, nofollow'))).toBe(false)
    expect(validSnapshotHtml(path, html.replace('lang="en"', 'lang="fr"'))).toBe(false)
    expect(discoveryKind(path.replace('/en/', '/fr/'), DISCOVERY_LOCALES)).toBeNull()
    expect(discoveryPolicy('html', undefined, path).isCacheable!(
      new Response(html, { headers: { 'content-type': 'text/html' } }),
    )).toBe(false)
    for (const request of [
      new Request(origin + path + '?plan=enterprise'),
      new Request(origin + path + '?checkout=success'),
      new Request(origin + path, { headers: { cookie: 'next-auth.session-token=test' } }),
      new Request(origin + path, { headers: { authorization: 'Bearer test' } }),
      new Request(origin + path, { headers: { rsc: '1' } }),
      new Request(origin + path, { headers: { 'x-draft-mode': '1' } }),
      new Request(origin + path, { method: 'POST' }),
    ]) expect(await discoverySnapshot(request, storage, remote)).toBeNull()
  }
  expect(storage.fetch).not.toHaveBeenCalled()
  expect(remote).not.toHaveBeenCalled()
  for (const path of ['/en/business/pilot', '/en/business/resources/draft', '/en/merchant',
    '/en/merchant/plan', '/en/merchant/purchase', '/en/merchant/store', '/api/merchant/workspaces']) {
    expect(snapshotPaths.has(path)).toBe(false)
    expect(discoveryKind(path, DISCOVERY_LOCALES)).toBeNull()
  }
  const consumer = markup('/en/business').split('/en/business').join('/en/pricing')
  expect(validSnapshotHtml('/en/pricing', consumer)).toBe(false)
})

it('requires the existing localized application SEO and schema contract on both anonymous landings', () => {
  for (const locale of DISCOVERY_LOCALES) {
    for (const suffix of ['', '/compare']) {
      const path = '/' + locale + '/try-on/glasses' + suffix
      const html = markup(path)
      expect(validSnapshotHtml(path, html)).toBe(true)
      for (const marker of ['<title>', 'canonical', 'description', 'og:url', 'index, follow', '<h1>',
        'SoftwareApplication', '"url":', ...(suffix ? [] : ['FAQPage'])]) {
        expect(validSnapshotHtml(path, html.replace(marker, 'removed'))).toBe(false)
      }
      expect(validSnapshotHtml(path, html.replace('index, follow', 'noindex, nofollow'))).toBe(false)
      expect(validSnapshotHtml(path, html.replace('{"@type"', '{invalid'))).toBe(false)
      expect(validSnapshotHtml(path, html.replace('"url":"https://', '"url":"http://'))).toBe(false)
      expect(validSnapshotHtml(path, html.replace('lang="' + locale + '"', 'lang="it"'))).toBe(false)
      expect(validSnapshotHtml('/en/blog', html.split(path).join('/en/blog'))).toBe(false)
    }
  }
})
