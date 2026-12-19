import { expect, test } from '@playwright/test'

const signInLink = (page: import('@playwright/test').Page) =>
  // A prerendered Suspense fallback can remain in the DOM while hidden after
  // hydration; only the visible CTA reflects the live URL handoff context.
  page.locator('main:visible a[href^="/en/auth/signin?callbackUrl="]:visible').first()

test('Style Explorer anonymous entry serves its public marketing without a request-time render', async ({ page }) => {
  const response = await page.goto('/en/style-explorer')
  expect(response?.status()).toBe(200)
  await expect(page.locator('main h1')).toBeVisible()
  await expect(signInLink(page)).toHaveAttribute(
    'href', '/en/auth/signin?callbackUrl=%2Fen%2Fstyle-explorer',
  )
})

test('Face Analysis handoff survives hydration in sign-in callback URL', async ({ page }) => {
  page.on('pageerror', (error) => console.log(`[style-explorer] pageerror: ${error.message}`))
  page.on('requestfailed', (request) => console.log(`[style-explorer] failed: ${request.url()}: ${request.failure()?.errorText}`))
  const response = await page.goto('/en/style-explorer?source=face-analysis&taskId=analysis-1')
  expect(response?.status()).toBe(200)
  console.log('[style-explorer] browser state:', JSON.stringify(await page.evaluate(() => ({
    location: window.location.href,
    scripts: document.scripts.length,
    visibleCtas: Array.from(document.querySelectorAll('main a[href*="callbackUrl"]')).map((a) => ({
      href: a.getAttribute('href'),
      visible: !!(a as HTMLElement).getClientRects().length,
    })),
  }))))
  await expect(signInLink(page)).toHaveAttribute(
    'href',
    '/en/auth/signin?callbackUrl=%2Fen%2Fstyle-explorer%3Fsource%3Dface-analysis%26taskId%3Danalysis-1',
  )
})

test('ambiguous duplicate task IDs cannot be forwarded to sign-in', async ({ page }) => {
  const response = await page.goto('/en/style-explorer?source=face-analysis&taskId=a&taskId=b')
  expect(response?.status()).toBe(200)
  await expect(signInLink(page)).toHaveAttribute(
    'href', '/en/auth/signin?callbackUrl=%2Fen%2Fstyle-explorer',
  )
})

for (const width of [390, 1440]) {
  test(`production public image variants load at ${width}px with crawlable metadata`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const response = await page.goto('/en/blog', { waitUntil: 'domcontentloaded' })
    expect(response?.status()).toBe(200)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/blog$/)
    await expect(page.locator('link[hreflang="x-default"]')).toHaveCount(1)
    const covers = page.locator('img[srcset*="/public-media/"]')
    await expect(covers.first()).toBeAttached()
    await covers.first().scrollIntoViewIfNeeded()
    await expect.poll(() => covers.evaluateAll(elements => elements.some(element => {
      const image = element as HTMLImageElement
      return image.currentSrc.includes('/public-media/') && image.complete && image.naturalWidth > 0 && !!image.alt
    }))).toBe(true)
    expect(errors.filter(message => /hydration|ChunkLoadError/i.test(message))).toEqual([])
  })
}
