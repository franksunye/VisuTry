import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TryOnResultImage, TryOnThumbnail } from '../../src/components/OptimizedImage'
import { tryOnMediaPath } from '../../src/lib/tryon-media'
import { test, expect } from '@playwright/test'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getPlatformProxy } from 'wrangler'
import { privateMedia } from '../../cloudflare-router/private-media'
import { authorizedMediaDecision } from '../../src/lib/tryon-edge-read'

// A fresh local R2 simulator per browser. Never load a project Wrangler config.
test('@revenue-critical private try-on image streams from local R2, reauthorizes and denies after logout', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'media-fixture-'))
  const configPath = join(root, 'wrangler.json')
  writeFileSync(configPath, JSON.stringify({
    name: 'offline-media-test', compatibility_date: '2025-01-01',
    r2_buckets: [{ binding: 'MEDIA', bucket_name: 'local-test-only' }],
  }))
  const proxy = await getPlatformProxy({ configPath, persist: false })
  const original = process.env
  try {
    const bucket = proxy.env.MEDIA as { put(key: string, bytes: Uint8Array, options: object): Promise<unknown> }
    const pixels = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
    const key = 'tryon/result/synthetic'
    await bucket.put(key, pixels, { httpMetadata: { contentType: 'image/png', cacheControl: 'private, no-store' },
      customMetadata: { 'visutry-key': key } })
    const local = 'http://127.0.0.1:3001'
    process.env = { ...original, VERCEL_ENV: 'production' }
    const src = tryOnMediaPath('synthetic', 'result')
    process.env = original
    const resultHtml = renderToStaticMarkup(createElement(TryOnResultImage, { src, useFill: true }))
    const historyHtml = renderToStaticMarkup(createElement(TryOnThumbnail, { src, priority: true }))
    for (const html of [resultHtml, historyHtml]) {
      expect(html).toContain('src="' + src + '"')
      expect(html).not.toContain('/_next/image')
      expect(html.toLowerCase()).not.toContain('srcset=')
    }
    let checks = 0
    let signedIn = true
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== local) return route.abort()
      if (url.pathname === '/fixture') return route.fulfill({ contentType: 'text/html',
        body: resultHtml })
      if (url.pathname !== '/api/try-on/authorized/owner/synthetic/media/result') return route.abort()
      const input = new Request('https://www.visutry.com' + url.pathname, { headers: { cookie: 'synthetic=fixture' } })
      const result = await privateMedia(input, { ROUTER_ENV: 'production', VERCEL_ORIGIN: 'https://visutry.vercel.app',
        TRYON_MEDIA: proxy.env.MEDIA as never }, async request => {
        checks++
        if (!signedIn) return new Response(null, { status: 401 })
        process.env = { ...original, VERCEL_ENV: 'production', CONSUMER_MEDIA_R2_BUCKET: 'visutry-consumer-media-prod' }
        try {
          return authorizedMediaDecision(request, 'owner', 'synthetic', 'result', 'r2:' + key, null)!
        } finally { process.env = original }
      })
      return route.fulfill({ status: result!.status, headers: Object.fromEntries(result!.headers.entries()),
        body: Buffer.from(await result!.arrayBuffer()) })
    })
    await page.goto(local + '/fixture')
    expect(await page.locator('img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1)
    const read = () => page.evaluate(async () => {
      const res = await fetch(document.images[0].src)
      return [res.status, res.headers.get('cache-control'), res.headers.get('x-visutry-media-source'),
        Array.from(new Uint8Array(await res.arrayBuffer()))]
    })
    expect(await read()).toEqual([200, 'private, no-store', 'r2', [...pixels]])
    signedIn = false
    expect(await read()).toEqual([401, 'private, no-store', null, []])
    expect(checks).toBe(3)
    signedIn = true
    await page.setContent(historyHtml)
    await expect.poll(() => page.locator('img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1)
    expect(await page.locator('img').getAttribute('src')).toBe(src)
  } finally {
    process.env = original
    await proxy.dispose()
    rmSync(root, { force: true, recursive: true })
  }
})
