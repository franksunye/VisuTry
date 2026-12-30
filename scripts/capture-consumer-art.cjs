const fs = require('fs'),
  { chromium } = require('playwright')
if (process.env.APP_ENV !== 'local' || process.env.TEST_MODE !== 'true' || process.env.ENABLE_MOCKS !== 'true')
  throw Error('Local Mock required')
const out = process.argv[2] || '.local/consumer15',
  base = 'http://127.0.0.1:3001'
fs.mkdirSync(out, { recursive: true })
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: [
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      '--no-proxy-server',
      '--disable-gpu',
    ],
  })
  const paths = new Set()
  for (let s of ['core', 'blog', 'dynamic']) {
    const xml = await (await fetch(base + '/sitemaps/' + s + '.xml')).text()
    fs.writeFileSync(out + '/' + s + '.xml', xml)
    for (let m of xml.matchAll(/<loc>(https?:[^<]+)<\/loc>/g)) {
      let p = new URL(m[1]).pathname
      if (!p.includes('/business')) paths.add(p)
    }
  }
  const langs = 'en ar de ja es pt id fr ru'.split(' ')
  const routes = [
    '',
    '/blog',
    '/discover',
    '/face-analysis',
    '/try-on/glasses',
    '/try-on/glasses/compare',
    '/face-shape-detector',
    '/style-explorer',
    '/store',
    '/store/ello-sunglasses',
    '/c/ello-sunglasses/petite-fit',
    '/pricing',
    '/auth/signin',
    '/payments',
    '/success',
    '/cancel',
    '/dashboard',
    '/dashboard/history',
    '/try-on/outfit',
    '/try-on/accessories',
    '/try-on/shoes',
  ]
  const pages = [...new Set([...routes.flatMap((r) => langs.map((l) => '/' + l + r)), ...paths])]
  fs.writeFileSync(out + '/routes.json', JSON.stringify(pages, null, 2))
  let queue = pages.flatMap((p) => [430, 1440].map((w) => [p, w]))
  if (process.env.STRESS) queue = pages.flatMap((p) => [360, 768].map((w) => [p, w]))
  if (process.argv[3]) queue = queue.filter(([p]) => new RegExp(process.argv[3]).test(p))
  await Promise.all(
    Array.from({ length: Number(process.env.WORKERS || 2) }, async () => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' })
      while (queue.length) {
        const [p, w] = queue.shift(),
          file = out + '/' + p.slice(1).replaceAll('/', '_') + '-' + w
        if (fs.existsSync(file + '.json')) continue
        const page = await ctx.newPage()
        await page.addInitScript(() => {
          window.cls = 0
          new PerformanceObserver((list) =>
            list.getEntries().forEach((e) => {
              if (!e.hadRecentInput) window.cls += e.value
            }),
          ).observe({ type: 'layout-shift', buffered: true })
        })
        try {
          await page.setViewportSize({ width: w, height: w === 430 ? 932 : 960 })
          let res = await page.goto(base + p, { waitUntil: 'domcontentloaded', timeout: 90000 })
          await page.evaluate(() => {
            for (let i of document.images) i.loading = 'eager'
          })
          await page.waitForLoadState('load', { timeout: 10000 }).catch(() => {})
          await page.waitForTimeout(150)
          await page.evaluate(() =>
            Promise.race([
              Promise.allSettled([...document.images].map((i) => i.decode())),
              new Promise((r) => setTimeout(r, 3500)),
            ]),
          )
          const data = await page.evaluate(() => ({
            url: location.pathname,
            title: document.title,
            h1: document.querySelector('h1')?.innerText,
            overflow: document.documentElement.scrollWidth - innerWidth,
            cls: window.cls,
            og: document.querySelector('meta[property="og:image"]')?.content,
            images: [...document.images].map((i) => [i.currentSrc || i.src, i.naturalWidth, i.alt]),
            css: [
              ...new Set(
                [...document.querySelectorAll('*')]
                  .map((i) => getComputedStyle(i).backgroundImage)
                  .filter((s) => s.includes('url(')),
              ),
            ],
            requests: performance
              .getEntriesByType('resource')
              .filter((e) => e.initiatorType === 'img' || /\.(webp|jpg|png|avif|svg)/.test(e.name))
              .map((e) => [e.name, e.encodedBodySize]),
          }))
          await page.screenshot({
            path: file + '.jpg',
            quality: 78,
            fullPage: true,
            animations: 'disabled',
            timeout: 15000,
          })
          fs.writeFileSync(file + '.json', JSON.stringify({ p, w, status: res.status(), ...data }))
          console.log(p, w, res.status(), data.overflow, data.images.length)
        } catch (e) {
          console.error(p, w, String(e).slice(0, 150))
        } finally {
          await page.close().catch(() => {})
        }
      }
    }),
  )
  await browser.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
