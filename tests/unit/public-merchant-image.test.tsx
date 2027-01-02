/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server'
import { ImageConfigContext } from 'next/dist/shared/lib/image-config-context.shared-runtime'
import { imageConfigDefault } from 'next/dist/shared/lib/image-config'
import { ShopperImage } from '@/components/store/ShopperImage'
import { GET } from '@/app/api/store/public-image/[...parts]/route'
import { imageForPublishedSlot, merchantImagePath, parseMerchantImage } from '@/modules/store/application/public-image-contract'
import { publicMerchantImage } from '../../cloudflare-router/public-merchant-image'

const site = 'https://www.visutry.com'
const page = '/en/store/shop-a'
const shopify = 'https://cdn.shopify.com/s/files/1/2654/9948/files/Classic-1.jpg?v=1781033910'
const blob = 'https://test.public.blob.vercel-storage.com'
const name = '0123456789abcdef0123456789abcdef.webp'
const frame = blob + '/merchant-catalog/shop-a/product/2026-01-01/' + name
const logo = blob + '/merchant-brand/shop-a/logo/' + name
const hero = blob + '/merchant-brand/shop-a/hero/c1/' + name
const env = { ROUTER_ENV: 'production', VERCEL_ORIGIN: 'https://visutry.vercel.app' }
const url = (path = page, src = shopify, width = 384) => site + merchantImagePath(path, src, width)
const cache = new Map<string, Response>()
const waitUntil = jest.fn()
const network = jest.fn()
const injected = globalThis as typeof globalThis & { __VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__?: unknown }
const originalFetch = globalThis.fetch
const fetchImage = (target = url(), headers: Record<string, string> = { accept: 'image/webp' }) =>
  publicMerchantImage(new Request(target, { headers }), env, { waitUntil })

function published(path: string, src = shopify) {
  const html = renderToStaticMarkup(<ImageConfigContext.Provider value={{
    ...imageConfigDefault, deviceSizes: [640, 828, 1080, 1200, 1920, 2048], imageSizes: [64, 96, 128, 256, 384],
  }}>
    <ShopperImage alt="Frame" publicImagePage={path} sizes="(max-width: 640px) 100vw, 25vw" src={src} />
  </ImageConfigContext.Provider>)
  cache.set(site + path, new Response(html, { headers: { 'content-type': 'text/html' } }))
  return html
}

beforeEach(() => {
  cache.clear()
  network.mockReset().mockImplementation(() => new Response('original', {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600', Vary: 'Accept' },
  }))
  globalThis.fetch = network
  injected.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__ = {
    match: async (request: Request) => cache.get(request.url)?.clone(),
    put: async (request: Request, value: Response) => { cache.set(request.url, value) },
  }
})
afterEach(() => {
  globalThis.fetch = originalFetch
  delete injected.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__
})

it('allows exact immutable Blob uploads only for the corresponding slot and owner', () => {
  expect(imageForPublishedSlot(frame, 'product', 'shop-a', 'c1')).toBe(true)
  expect(imageForPublishedSlot(frame, 'product', 'shop-b', 'c1')).toBe(false)
  expect(imageForPublishedSlot(logo, 'logo', 'shop-a', 'c1')).toBe(true)
  expect(imageForPublishedSlot(logo, 'product', 'shop-a', 'c1')).toBe(false)
  expect(imageForPublishedSlot(hero, 'hero', 'shop-a', 'c1')).toBe(true)
  expect(imageForPublishedSlot(hero, 'hero', 'shop-a', 'c2')).toBe(false)
  expect(imageForPublishedSlot(shopify, 'product', 'shop-a', 'c1')).toBe(true)
})
it.each([frame + '?token=secret', logo.replace('.public.', '.private.'), blob + '/tryon/result/' + name,
  shopify.replace('cdn.shopify.com', 'example.org'), shopify.replace('jpg', 'svg'), shopify + '&preview=1',
  '/api/store/design-assets/draft', 'https://127.0.0.1/photo.jpg'])('rejects unapproved source %s', async src => {
  expect(imageForPublishedSlot(src, 'product', 'shop-a', 'c1')).toBe(false)
  expect(GET(new Request(url(page, src))).status).toBe(404)
  expect((await fetchImage(url(page, src)))?.status).toBe(404)
  expect(network).not.toHaveBeenCalled()
})
it('retains responsive Next widths and exact local optimizer fallback without extra query inputs', () => {
  const html = published(page)
  for (const width of [256, 384, 640, 828, 1080, 1200, 1920, 2048]) {
    expect(html).toContain(merchantImagePath(page, shopify, width) + ' ' + width + 'w')
    expect(GET(new Request(url(page, shopify, width))).headers.get('location'))
      .toBe('/_next/image?url=' + encodeURIComponent(shopify) + '&w=' + width + '&q=75')
  }
  for (const target of [url(page, shopify, 120), url() + '&preview=true', url() + '&url=another', url('/en/store/a/kiosk'), url('/en/merchant/shop-a')]) {
    expect(parseMerchantImage(new URL(target))).toBeNull()
  }
})
it.each([page, '/en/c/shop-a/launch'])('requires current publication on cold and warm reads of %s', async path => {
  expect((await fetchImage(url(path)))?.status).toBe(307)
  expect(network).not.toHaveBeenCalled()
  published(path)
  const first = await fetchImage(url(path), { cookie: 'test=private', accept: 'image/webp' })
  expect(first?.headers.get('x-visutry-merchant-image')).toBe('MISS')
  expect(first?.headers.has('cache-tag')).toBe(false)
  expect(await first?.text()).toBe('original')
  expect(network.mock.calls[0][0].url).toBe(env.VERCEL_ORIGIN + '/_next/image?url=' + encodeURIComponent(shopify) + '&w=384&q=75')
  expect([...network.mock.calls[0][0].headers.entries()]).toEqual([['accept', 'image/webp']])
  const hit = await fetchImage(url(path))
  expect(hit?.headers.get('x-visutry-merchant-image')).toBe('HIT')
  expect(await hit?.text()).toBe('original')
  expect(network).toHaveBeenCalledTimes(1)
  expect([...cache.values()].at(-1)?.headers.get('cache-tag')).toBe(path === page
    ? 'visutry:public-html:store:en:shop-a' : 'visutry:public-html:campaign:en:shop-a:launch')
  await fetchImage(url(path), { accept: 'image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8' })
  await fetchImage(url(path, shopify, 640))
  expect(network).toHaveBeenCalledTimes(3)
  expect((await fetchImage(url('/en/store/shop-b')))?.status).toBe(307)
  published(path, logo)
  expect((await fetchImage(url(path)))?.status).toBe(307)
  cache.delete(site + path)
  expect((await fetchImage(url(path)))?.status).toBe(307)
  expect(network).toHaveBeenCalledTimes(3)
})
it('falls back on credentials, ranges, unsupported negotiation, private upstream or cache failure', async () => {
  published(page)
  const bypass: Record<string, string>[] = [{ authorization: 'Bearer token' }, { range: 'bytes=1-4' }, { accept: 'image/svg+xml' }]
  for (const headers of bypass) expect((await fetchImage(url(), headers))?.status).toBe(307)
  expect(network).not.toHaveBeenCalled()
  for (const [key, value] of [['set-cookie','x=y'], ['cache-control','private'], ['content-type','text/html'], ['vary','Cookie']]) {
    const headers = new Headers({ 'content-type': 'image/jpeg', 'cache-control': 'public' })
    headers.set(key, value)
    network.mockResolvedValueOnce(new Response('deny', { headers }))
    expect((await fetchImage())?.status).toBe(307)
  }
  injected.__VISUTRY_PUBLIC_HTML_OFFLOAD_CACHE__ = { match: async () => { throw new Error('down') } }
  expect((await fetchImage())?.status).toBe(307)
  expect(cache.size).toBe(1)
})

describe('isolated public derivative bucket', () => {
  function storage() {
    let record: { key: string; data: ArrayBuffer; identity: string; uploaded: Date } | undefined
    const get = jest.fn(async (_key: string) => record ? {
      body: new Response(record.data).body!,
      uploaded: record.uploaded, size: record.data.byteLength,
      customMetadata: { identity: record.identity }, httpMetadata: { contentType: 'image/webp' },
    } : null)
    const put = jest.fn(async (key: string, data: ArrayBuffer, options: { customMetadata: { identity: string } }) => {
      record = { key, data, identity: options.customMetadata.identity, uploaded: new Date() }
    })
    const read = async (href = url(), accept = 'image/webp') => {
      const pending: Promise<unknown>[] = []
      const result = await publicMerchantImage(new Request(href, { headers: { accept } }),
        { ...env, MERCHANT_IMAGE_CACHE: { get, put } }, { waitUntil(task) { pending.push(task) } })
      await Promise.all(pending)
      return result!
    }
    return { get, put, read, expire() { record!.uploaded = new Date(0) } }
  }

  beforeEach(() => {
    network.mockImplementation(() => new Response('image', { headers: {
      'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400', 'Content-Length': '5',
    } }))
  })

  const campaign = '/en/c/shop-a/launch'
  it.each([shopify, frame, logo])('shares only derivative bytes between independently published pages for %s', async src => {
    const bucket = storage()
    published(page, src)
    const first = await bucket.read(url(page, src))
    expect(first.headers.get('x-visutry-merchant-image')).toBe('MISS')
    expect((await bucket.read(url(campaign, src))).status).toBe(307)
    expect(bucket.get).toHaveBeenCalledTimes(1)
    published(campaign, src)
    const reuse = await bucket.read(url(campaign, src))
    expect(reuse.headers.get('x-visutry-merchant-image')).toBe('R2')
    expect(await reuse.text()).toBe(await first.text())
    expect([...cache.values()].at(-1)?.headers.get('cache-tag')).toBe('visutry:public-html:campaign:en:shop-a:launch')
    expect((await bucket.read(url(campaign, src))).headers.get('x-visutry-merchant-image')).toBe('HIT')
    published(campaign, hero)
    expect((await bucket.read(url(campaign, src))).status).toBe(307)
    expect((await bucket.read(url(page, src))).headers.get('x-visutry-merchant-image')).toBe('HIT')
    expect(bucket.get).toHaveBeenCalledTimes(2)
    expect(bucket.put).toHaveBeenCalledTimes(1)
    expect(network).toHaveBeenCalledTimes(1)
  })

  it('can fill from a campaign first, keeping the merchant, version, width and Accept isolated', async () => {
    const bucket = storage()
    published(campaign)
    expect((await bucket.read(url(campaign))).headers.get('x-visutry-merchant-image')).toBe('MISS')
    cache.clear()
    published(page)
    expect((await bucket.read()).headers.get('x-visutry-merchant-image')).toBe('R2')
    const other = '/en/c/shop-b/launch'
    published(other)
    const revised = shopify + '1'
    published(campaign, revised)
    for (const [href, accept] of [[url(other)], [url(campaign, revised)], [url(page, shopify, 640)], [url(), 'image/avif']]) {
      expect((await bucket.read(href, accept)).headers.get('x-visutry-merchant-image')).toBe('MISS')
    }
    expect(network).toHaveBeenCalledTimes(5)
    expect(bucket.put).toHaveBeenCalledTimes(1)
  })

  it('reuses the versioned derivative across PoPs only with current publication proof', async () => {
    const bucket = storage()
    published(page)
    expect((await bucket.read()).headers.get('x-visutry-merchant-image')).toBe('MISS')
    expect(bucket.put).toHaveBeenCalledWith(expect.stringMatching(/^v1\/\d+$/), expect.anything(),
      expect.objectContaining({ onlyIf: { etagDoesNotMatch: '*' } }))
    cache.clear()
    expect((await bucket.read()).status).toBe(307)
    expect(bucket.get).toHaveBeenCalledTimes(1)
    published(page)
    const otherRegion = await bucket.read()
    expect(otherRegion.headers.get('x-visutry-merchant-image')).toBe('R2')
    expect(await otherRegion.text()).toBe('image')
    expect((await bucket.read()).headers.get('x-visutry-merchant-image')).toBe('HIT')
    expect(network).toHaveBeenCalledTimes(1)
    // Even if the storage backend returns another tenant's object, do not serve it.
    published('/en/store/shop-b')
    expect((await bucket.read(url('/en/store/shop-b'))).headers.get('x-visutry-merchant-image')).toBe('MISS')
    expect(bucket.put).toHaveBeenCalledTimes(1)
    bucket.expire()
    cache.clear()
    published(page)
    expect((await bucket.read()).headers.get('x-visutry-merchant-image')).toBe('MISS')
    expect(network).toHaveBeenCalledTimes(3)
  })

  it('keeps the original optimizer on R2 errors and skips unversioned or oversized objects', async () => {
    const bucket = storage()
    const raw = shopify.split('?')[0]
    published(page, raw)
    expect(await (await bucket.read(url(page, raw))).text()).toBe('image')
    expect(bucket.get).not.toHaveBeenCalled()
    published(page)
    bucket.get.mockRejectedValueOnce(new Error('offline'))
    expect(await (await bucket.read()).text()).toBe('image')
    network.mockImplementationOnce(() => new Response('large', { headers: {
      'Content-Type': 'image/webp', 'Cache-Control': 'public', 'Content-Length': '262145',
    } }))
    expect(await (await bucket.read(url(page, shopify, 640))).text()).toBe('large')
    expect(bucket.put).not.toHaveBeenCalled()
  })
})
