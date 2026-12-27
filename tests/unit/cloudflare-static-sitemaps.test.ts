/** @jest-environment node */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readStaticSitemap } from '../../cloudflare-router/static-sitemaps'
import { STATIC_MAPS } from '../../cloudflare-router/discovery-documents'
import { buildCoreSitemapEntries } from '@/lib/sitemap-static'
import { serializeSitemap } from '@/lib/sitemap-xml'

const site = 'https://www.visutry.com'

it('builds the actual static routes and preserves XML bytes through the asset binding', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cf-sitemap-'))
  try {
    execFileSync(process.execPath, ['scripts/stage-static-sitemaps.cjs', dir], { stdio: 'inherit' })
    const coreXml = readFileSync(join(dir, '__discovery/sitemaps/core.xml'), 'utf8')
    const datedUrls = Array.from(coreXml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>2026-11-21<\/lastmod>/g), (match) => match[1])
    expect(datedUrls.sort()).toEqual([
      site + '/en/style/round-face',
      site + '/en/sunglasses-for/round-face',
    ])
    for (const path of STATIC_MAPS) {
      const bytes = readFileSync(join(dir, '__discovery', path))
      const assets = { fetch: async (req: Request) => {
        expect(req.url).toBe(site + '/__discovery' + path)
        expect(req.method).toBe('GET')
        expect(req.headers.has('user-agent')).toBe(false)
        return new Response(bytes.toString('utf8'), { headers: { 'content-type': 'application/xml' } })
      } }
      const result = await readStaticSitemap(new Request(site + path, { headers: { 'user-agent': 'crawler' } }), assets)
      expect(result?.headers.get('x-visutry-edge-cache')).toBe('STATIC')
      expect(Buffer.from(await result!.arrayBuffer()).equals(bytes)).toBe(true)
      expect((await readStaticSitemap(new Request(site + path, { method: 'HEAD' }), assets))?.body).toBeNull()
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 60000)

it('publishes verified content dates only for the two English round-face pages across build dates', () => {
  const roundFacePaths = ['/en/style/round-face', '/en/sunglasses-for/round-face']
  const entries = buildCoreSitemapEntries(site)
  const shapeEntries = entries.filter((entry) => /\/(?:style|sunglasses-for)\//.test(entry.url))
  expect(shapeEntries.filter((entry) => entry.lastModified).map((entry) => entry.url).sort())
    .toEqual(roundFacePaths.map((path) => site + path).sort())
  for (const path of roundFacePaths) {
    expect(entries.find((entry) => entry.url === site + path)?.lastModified).toBe('2026-11-21')
  }
  const xml = serializeSitemap(entries)
  expect(xml.match(/<lastmod>2026-11-21<\/lastmod>/g)).toHaveLength(2)
  jest.useFakeTimers()
  try {
    jest.setSystemTime(new Date('2027-06-01T12:00:00Z'))
    expect(serializeSitemap(buildCoreSitemapEntries(site))).toBe(xml)
  } finally {
    jest.useRealTimers()
  }
})

it('preserves bypasses and falls back on missing, invalid and unavailable assets', async () => {
  const url = site + '/sitemaps/core.xml'
  const assets = { fetch: jest.fn(async () => new Response('missing', { status: 404 })) }
  for (const req of [
    new Request(site + '/sitemaps/dynamic.xml'), new Request(url + '?q=1'),
    new Request(url, { method: 'POST' }), new Request(url, { headers: { cookie: 'test=1' } }),
    new Request(url, { headers: { authorization: 'test' } }), new Request(url, { headers: { rsc: '1' } }),
    new Request(url, { headers: { 'if-none-match': '"old"' } }), new Request(url, { headers: { range: 'bytes=0-10' } }),
  ]) expect(await readStaticSitemap(req, assets)).toBeNull()
  expect(assets.fetch).not.toHaveBeenCalled()
  const request = new Request(url)
  expect(await readStaticSitemap(request, assets)).toBeNull()
  expect(await readStaticSitemap(request, { fetch: async () => { throw new Error('offline') } })).toBeNull()
  expect(await readStaticSitemap(request, { fetch: async () => new Response('truncated',
    { headers: { 'content-type': 'application/xml' } }) })).toBeNull()
})
