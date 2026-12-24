/** @jest-environment node */
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { blogSnapshot, blogPaths } from '../../cloudflare-router/blog-snapshots'
import { stageBlogSnapshots } from '../../scripts/public-blog-snapshots'
import { discoveryPolicy } from '../../cloudflare-router/discovery-documents'
import { handlePublicHtmlOffload } from '../../cloudflare-router/public-html-offload'

const rev = 'a'.repeat(40)
const origin = 'https://www.visutry.com'
const assets = { fetch: async () => new Response(rev) }
const object = (payload: string) => new Response(payload, {
  headers: { 'content-type': 'application/json', 'x-robots-tag': 'noindex, nofollow' },
})
const markup = (path: string) => '<html lang="' + path.split('/')[1] + '"><head><link rel="canonical" href="' +
  origin + path + '"><link rel="alternate" hreflang="fr"><script type="application/ld+json">{}</script>' +
  '<script src="/_next/static/a.js"></script></head><body>Article</body></html>'

it('moves only immutable canonical pages from the same Next release through the edge', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-'))
  const routes: Record<string, { initialRevalidateSeconds: number | false }> = {}
  try {
    expect(blogPaths.size).toBe(18)
    for (const path of blogPaths) {
      routes[path] = { initialRevalidateSeconds: false }
      const base = join(dir, '.next/server/app', path)
      mkdirSync(base, { recursive: true })
      writeFileSync(base + '.html', markup(path))
      writeFileSync(base + '.meta', '{}')
    }
    const manifest = join(dir, '.next/prerender-manifest.json')
    writeFileSync(manifest, JSON.stringify({ routes }))
    expect(stageBlogSnapshots(dir, rev)).toBe(18)
    for (const path of blogPaths) {
      const request = new Request(origin + path)
      const snapshot = await blogSnapshot(request, assets, async name => object(readFileSync(join(dir, 'public', name), 'utf8')))
      expect(snapshot?.headers.has('x-robots-tag')).toBe(false)
      expect(snapshot?.headers.get('x-visutry-html-source')).toBe('next-static')
      expect(await snapshot?.clone().text()).toBe(markup(path))
      const policy = discoveryPolicy('html', { id: 'A', timestamp: '2020-01-01' }, path)
      expect(policy.cacheKey(request).url).toContain('worker=A-stable')
      expect(policy.storageTtlSeconds).toBe(3600)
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
    expect(stageBlogSnapshots(dir, rev)).toBe(16)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('fails open to the canonical handler on mismatches and does not access objects on bypass', async () => {
  const path = '/en/blog'
  const url = origin + path
  const request = new Request(url)
  const fetchObject = jest.fn(async () => object('{}'))
  for (const req of [new Request(url + '?x=1'), new Request(url + '/draft'), new Request(origin + '/en'),
    ...['cookie', 'authorization', 'rsc', 'next-router-prefetch', 'range', 'if-none-match'].map(
      name => new Request(url, { headers: { [name]: '1' } }))]) {
    expect(await blogSnapshot(req, assets, fetchObject)).toBeNull()
  }
  expect(fetchObject).not.toHaveBeenCalled()
  const data = { revision: rev, path, html: markup(path) }
  for (const change of [{ revision: 'b'.repeat(40) }, { path: '/fr/blog' }, { html: markup('/fr/blog') },
    { html: markup(path).replace('<head>', '<head><meta name="robots" content="noindex">') }]) {
    expect(await blogSnapshot(request, assets, async () => object(JSON.stringify({ ...data, ...change })))).toBeNull()
  }
  expect(await blogSnapshot(request, assets, async () => new Response('gone', { status: 404 }))).toBeNull()
  expect(await blogSnapshot(request, assets, async () => { throw new Error('offline') })).toBeNull()
})
