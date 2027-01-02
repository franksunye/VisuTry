import { stageUpload } from '../../cloudflare-router/private-upload'
import { stagePath } from '../../src/lib/private-upload-policy'
import { createServer } from 'node:http'
import { promisify } from 'node:util'
import { execFile, execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getPlatformProxy } from 'wrangler'
import { privateMedia } from '../../cloudflare-router/private-media'
import { authorizedFacePhotoDecision, authorizedMediaDecision, faceAnalysisPhotoPath } from '../../src/lib/tryon-edge-read'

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
    const { src, resultHtml, historyHtml } = JSON.parse(execFileSync(process.execPath,
      ['--require', 'tsx/cjs', 'tests/fixtures/render-private-media.ts'], { encoding: 'utf8' }))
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

test('@revenue-critical private upload preserves original PNG through Worker and app SDK read, deletion retry and missing-object handling', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'stage-fixture-'))
  const configPath = join(root, 'wrangler.json')
  writeFileSync(configPath, JSON.stringify({ name: 'offline-stage-test', compatibility_date: '2025-01-01',
    r2_buckets: [{ binding: 'MEDIA', bucket_name: 'local-test-only' }] }))
  const proxy = await getPlatformProxy({ configPath, persist: false })
  try {
    const id = '0139a164-d833-4db8-b9cf-3bf176420811'
    const receipt = 'synthetic-opaque-receipt'.repeat(3)
    const pixels = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const local = 'http://127.0.0.1:3001'
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== local) return route.abort()
      if (url.pathname === '/fixture') return route.fulfill({ contentType: 'text/html', body: '<p>fixture</p>' })
      if (url.pathname !== stagePath) return route.abort()
      const body = route.request().postDataBuffer()!
      const input = new Request('https://www.visutry.com' + stagePath, {
        method: 'POST', body: new Uint8Array(body),
        headers: { origin: 'https://www.visutry.com', cookie: 'fixture=true', 'sec-fetch-site': 'same-origin',
          'content-length': String(body.length), 'content-type': route.request().headers()['content-type'] },
      })
      const res = await stageUpload(input, { ROUTER_ENV: 'production', VERCEL_ORIGIN: 'https://visutry.vercel.app',
        TRYON_MEDIA: proxy.env.MEDIA as never }, async () => Response.json({
          ids: [id], receipt, until: Date.now() + 60000,
        }, { headers: { 'cache-control': 'private, no-store' } }))
      return route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: await res.text() })
    })
    await page.goto(local + '/fixture')
    const send = () => page.evaluate(async ({ path, pixels }) => {
      const form = new FormData()
      form.set('userImage', new File([Uint8Array.from(atob(pixels), c => c.charCodeAt(0))], 'photo', { type: 'image/png' }))
      form.set('purpose', 'face')
      form.set('clientSubmissionId', 'submission')
      form.set('expectedUserId', 'fixture')
      const result = await fetch(path, { method: 'POST', body: form })
      return [result.status, await result.text()]
    }, { path: stagePath, pixels })
    expect(await send()).toEqual([200, JSON.stringify({ receipt })])
    expect(await send()).toEqual([403, ''])
    const bucket = proxy.env.MEDIA as {
      get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; size: number
        customMetadata: Record<string, string>; httpMetadata: { cacheControl: string; contentType: string } } | null>
      delete(key: string): Promise<void>
    }
    const obj = await bucket.get('face-analysis/' + id)
    expect(Buffer.from(await obj!.arrayBuffer()).toString('base64')).toBe(pixels)
    const key = 'face-analysis/' + id
    expect(obj!.customMetadata['visutry-key']).toBe(key)
    expect(obj!.httpMetadata.cacheControl).toBe('private, no-store')
    // Bind only to loopback. The S3 wire adapter reads the same temporary
    // Wrangler bucket as the Worker. Provider authentication is not simulated.
    const calls: string[] = []
    let outage = true
    const server = createServer(async (req, res) => {
      try {
        if (req.url?.split('?')[0] !== '/local-test-only/' + key || !req.headers.authorization) {
          res.writeHead(400).end()
          return
        }
        calls.push(req.method!)
        const failure = (status: number, code: string) => res.writeHead(status, { 'Content-Type': 'application/xml' })
          .end('<Error><Code>' + code + '</Code><Message>fixture</Message></Error>')
        if (req.method === 'DELETE') {
          if (outage) {
            outage = false
            failure(503, 'ServiceUnavailable')
          } else {
            await bucket.delete(key)
            res.writeHead(204).end()
          }
          return
        }
        const item = await bucket.get(key)
        if (!item) { failure(404, 'NoSuchKey'); return }
        res.writeHead(200, { 'Content-Type': item.httpMetadata.contentType,
          'Content-Length': item.size, 'Cache-Control': item.httpMetadata.cacheControl })
        res.end(Buffer.from(await item.arrayBuffer()))
      } catch { res.writeHead(500).end() }
    })
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    try {
      const address = server.address()
      if (!address || typeof address === 'string') throw new Error('Missing test endpoint')
      await promisify(execFile)(process.execPath, ['--require', 'tsx/cjs', 'tests/fixtures/private-upload-s3.ts',
        String(address.port), id, pixels], { timeout: 15000 })
      expect(calls).toEqual(['GET', 'DELETE', 'DELETE', 'GET'])
      expect(await bucket.get(key)).toBeNull()
    } finally { server.close() }
  } finally {
    await proxy.dispose()
    rmSync(root, { force: true, recursive: true })
  }
})

test('@revenue-critical unlocked analysis portrait stays same-origin for Canvas, denies deleted media and logout', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'face-photo-fixture-'))
  const configPath = join(root, 'wrangler.json')
  writeFileSync(configPath, JSON.stringify({
    name: 'offline-photo-test', compatibility_date: '2025-01-01',
    r2_buckets: [{ binding: 'MEDIA', bucket_name: 'local-test-only' }],
  }))
  const proxy = await getPlatformProxy({ configPath, persist: false })
  const original = process.env
  try {
    const bucket = proxy.env.MEDIA as {
      put(key: string, bytes: Uint8Array, options: object): Promise<unknown>
      delete(key: string): Promise<void>
    }
    const pixels = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
    const key = 'face-analysis/0139a164-d833-4db8-b9cf-3bf176420811'
    await bucket.put(key, pixels, { httpMetadata: { contentType: 'image/png', cacheControl: 'private, no-store' },
      customMetadata: { 'visutry-key': key } })
    const local = 'http://127.0.0.1:3002'
    process.env = { ...original, VERCEL_ENV: 'production', TRYON_EDGE_READS: 'on',
      CONSUMER_MEDIA_R2_BUCKET: 'visutry-consumer-media-prod' }
    const task = { retentionStatus: 'ACTIVE', metadata: { mediaProvider: 'r2' }, userImageUrl: 'r2:' + key }
    const src = faceAnalysisPhotoPath('synthetic', task.userImageUrl)
    expect(src).toBe('/api/face-analysis/authorized/synthetic/photo')
    let checks = 0
    let signedIn = true
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== local) return route.abort()
      if (url.pathname === '/fixture') return route.fulfill({ contentType: 'text/html', body: '<img src="' + src + '">' })
      if (url.pathname !== src) return route.abort()
      const input = new Request('https://www.visutry.com' + src, { headers: { cookie: 'synthetic=fixture' } })
      const result = await privateMedia(input, { ROUTER_ENV: 'production', VERCEL_ORIGIN: 'https://visutry.vercel.app',
        TRYON_MEDIA: bucket as never }, async request => {
        checks++
        if (!signedIn) return new Response(null, { status: 401 })
        return authorizedFacePhotoDecision(request, 'synthetic', task)!
      })
      return route.fulfill({ status: result!.status, headers: Object.fromEntries(result!.headers.entries()),
        body: Buffer.from(await result!.arrayBuffer()) })
    })
    await page.goto(local + '/fixture')
    const read = () => page.evaluate(async () => {
      const res = await fetch(document.images[0].src)
      return [res.status, res.headers.get('cache-control'), res.headers.get('x-visutry-media-source'),
        Array.from(new Uint8Array(await res.arrayBuffer()))]
    })
    expect(await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.drawImage(document.images[0], 0, 0)
      return ctx.getImageData(0, 0, 1, 1).data.length
    })).toBe(4)
    expect(await read()).toEqual([200, 'private, no-store', 'r2', [...pixels]])
    await bucket.delete(key)
    expect(await read()).toEqual([404, 'private, no-store', null, []])
    signedIn = false
    expect(await read()).toEqual([401, 'private, no-store', null, []])
    expect(checks).toBe(4)
  } finally {
    process.env = original
    await proxy.dispose()
    rmSync(root, { force: true, recursive: true })
  }
})
