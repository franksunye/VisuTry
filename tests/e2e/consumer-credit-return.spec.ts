import { expect, test } from '@playwright/test'

// In contrast to report unlocking, this order must not attach a report ID.
// Exercise the real IndexedDB restore and checkout cancellation on localhost.
for (const [locale, width] of [['en', 390], ['en', 1440], ['id', 375], ['ja', 1440]] as const) {
  const english = locale === 'en'
  test(`@consumer-release ${locale} ${width}: credits preserve both uploads and resume only after verification`, async ({
    page,
    baseURL,
  }) => {
    if (
      process.env.NODE_ENV !== 'test' ||
      process.env.ENABLE_MOCKS !== 'true' ||
      process.env.TEST_MODE !== 'true' ||
      !baseURL ||
      !/^http:\/\/(localhost|127\.0\.0\.1):300[12]\/?$/.test(baseURL)
    ) {
      throw new Error('Requires isolated local Mock')
    }
    const origin = new URL(baseURL).origin
    await page.setViewportSize({ width, height: width === 375 ? 667 : width === 390 ? 844 : 900 })
    const id = 'cs_mock_pair'
    const requests: { productType: string; unlockTaskId?: string; successUrl: string; cancelUrl: string }[] = []
    let attempts = 0
    let verified = false
    let submissions = 0
    const synchronous = english && width === 1440
    let polls = 0
    let comparisons = 0
    let earlySubmission = false
    await page.route('**/*', async (route) => {
      const { origin: host, pathname } = new URL(route.request().url())
      if (host !== origin) return route.abort()
      if (pathname === '/mock/credits')
        return route.fulfill({ contentType: 'text/html', body: '<h1>Local checkout</h1>' })
      if (!pathname.startsWith('/api/')) return route.continue()
      switch (pathname) {
        case '/api/auth/session':
          return route.fulfill({
            json: {
              expires: '2099-01-01T00:00:00Z',
              user: {
                id: 'consumer-fixture',
                name: 'Shopper',
                email: 'shopper@example.invalid',
                freeTrialsUsed: 1,
                premiumUsageCount: 0,
                creditsPurchased: verified ? 30 : 0,
                creditsUsed: 0,
                remainingTrials: verified ? 30 : 0,
                isPremium: false,
                isPremiumActive: false,
              },
            },
          })
        case '/api/auth/csrf':
          return route.fulfill({ json: { csrfToken: 'test' } })
        case '/api/try-on/pending-tasks':
          return route.fulfill({ json: [] })
        case '/api/payment/create-session':
          requests.push(route.request().postDataJSON())
          if (requests.length === 1)
            return route.fulfill({ status: 503, json: { error: 'Mock checkout unavailable' } })
          return route.fulfill({ json: { success: true, data: { sessionId: id, url: origin + '/mock/credits' } } })
        case '/api/payment/conversion':
          if (++attempts === 1) return route.fulfill({ status: 202, json: { status: 'pending' } })
          verified = true
          return route.fulfill({
            json: { success: true, status: 'completed', data: { productType: 'CREDITS_PACK', transactionId: id } },
          })
        case '/api/try-on/submit':
          submissions++
          if (!verified) earlySubmission = true
          return route.fulfill({ json: { success: true, data: synchronous
            ? { taskId: 'test-result', status: 'completed', resultImageUrl: '/assets/consumer15/amber.webp' }
            : { taskId: 'test-result', status: 'processing' } } })
        case '/api/try-on/glasses/compare/current':
          return route.fulfill({ json: { success: true, data: null } })
        case '/api/try-on/glasses/compare':
        case '/api/try-on/glasses/compare/frame':
          comparisons++
          return route.fulfill({ status: 409, json: { success: false } })
        case '/api/try-on/poll':
          polls++
          return route.fulfill({
            json: {
              success: true,
              data: {
                taskId: 'test-result',
                status: 'COMPLETED',
                resultImageUrl: '/assets/consumer15/amber.webp',
              },
            },
          })
        default:
          return route.fulfill({ json: { success: false } })
      }
    })
    await page.goto(`/${locale}/try-on/glasses`)
    const inputs = page.locator('input[type=file]')
    const original = 'public/assets/face-analysis/model-face-square-report.jpg'
    await inputs.nth(0).setInputFiles(original)
    await inputs.nth(1).setInputFiles('public/assets/glasses-presets/round-classic.jpg')
    const start = english
      ? page.getByRole('link', { name: 'View Plans', exact: true }).first()
      : locale === 'ja'
        ? page.getByRole('link', { name: 'プランを見る', exact: true }).first()
        : page.locator('a[data-credit-exhausted-cta]:visible').first()
    await start.click()
    const modal = page.getByRole('dialog')
    if (english) await expect(modal.getByText(/Credits only/)).toBeVisible()
    const buy = modal.locator('[data-checkout-actions]').getByRole('button')
    await expect(buy).toBeInViewport()
    await buy.click()
    const alert = modal.getByRole('alert')
    await expect(alert).not.toHaveText('Mock checkout unavailable')
    await expect(alert).toBeInViewport({ ratio: 1 })
    await expect(buy).toBeInViewport({ ratio: 1 })
    expect(await alert.evaluate(el => {
      const rect = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
    })).toBe(true)
    await expect(buy).toBeEnabled()
    // Same tick. The in-flight guard must also cover a second activation before render.
    await buy.evaluate((el) => {
      if (!(el instanceof HTMLButtonElement)) throw new Error('Expected a checkout button')
      el.click()
      el.click()
    })
    await page.waitForURL('**/mock/credits')
    expect(requests).toHaveLength(2)
    for (const body of requests) {
      expect(body.productType).toBe('CREDITS_PACK')
      expect(body).not.toHaveProperty('unlockTaskId')
      for (const url of [body.cancelUrl, body.successUrl]) {
        expect(new URL(url).origin).toBe(origin)
        expect(new URL(url).searchParams.get('conversion')).toBe('try_on')
      }
    }
    await page.goto(requests[1].cancelUrl)
    if (english) await expect(page.getByText('Payment not completed', { exact: true })).toBeVisible()
    for (const input of [inputs.nth(0), inputs.nth(1)]) {
      await expect.poll(() => input.evaluate((el) => (el as HTMLInputElement).files?.length)).toBe(1)
    }
    expect(submissions).toBe(0)
    await start.click()
    await buy.click()
    await page.waitForURL('**/mock/credits')
    expect(requests).toHaveLength(3)
    await page.goto(requests[2].successUrl.replace('{CHECKOUT_SESSION_ID}', id))
    await expect.poll(() => attempts).toBeGreaterThanOrEqual(2)
    await expect.poll(() => submissions, { timeout: 15000 }).toBe(1)
    expect(earlySubmission).toBe(false)
    const download = page.getByRole('button', { name: english ? 'Download look' : locale === 'ja' ? '保存' : 'Unduh', exact: true })
    await expect(download).toBeInViewport({ ratio: 1, timeout: 15000 })
    expect(polls).toBe(synchronous ? 0 : 1)
    await expect(page.locator('[data-try-on-action=start]')).toHaveCount(0)
    if (english) {
      await page.getByRole('link', { name: /Compare more frames/ }).click()
      const photo = page.locator('#compare-photo')
      await expect.poll(() => photo.evaluate(el => (el as HTMLInputElement).files?.[0]?.name))
        .toBe('model-face-square-report.jpg')
      expect(comparisons).toBe(0)
    } else {
      await page.getByRole('button', { name: locale === 'ja' ? '元の写真' : 'Lihat foto asli' }).click()
      await page.getByRole('button', { name: locale === 'ja' ? '試着結果' : 'Lihat hasil' }).click()
      await expect(page.locator('a[href$="#from-try-on"]')).toBeInViewport()
      await page.getByRole('button', { name: locale === 'ja' ? '再試着' : 'Coba lagi', exact: true }).click()
      await expect(page.locator('[data-try-on-action=start]')).toBeEnabled()
    }
    expect(submissions).toBe(1)
  })
}

test('@consumer-release short screen: Compare checkout error and retry stay together', async ({page, baseURL}) => {
  if (!baseURL || !/^http:\/\/(localhost|127\.0\.0\.1):300[12]\/?$/.test(baseURL) ||
      process.env.NODE_ENV !== 'test' || process.env.ENABLE_MOCKS !== 'true' || process.env.TEST_MODE !== 'true') {
    throw new Error('Requires isolated local Mock')
  }
  const { spentSession } = await import('../fixtures/consumer-first-session')
  const origin = new URL(baseURL).origin
  let attempts = 0
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/session') return route.fulfill({ json: spentSession })
    if (url.pathname === '/api/payment/create-session') {
      attempts++
      return route.fulfill({ status: 503, json: { error: 'internal checkout details' } })
    }
    return route.fulfill({ json: { success: true, data: null } })
  })
  await page.goto('/id/try-on/glasses/compare')
  await page.locator('a[data-credit-exhausted-cta]:visible').first().click()
  const actions = page.getByRole('dialog').locator('[data-checkout-actions]')
  const buy = actions.getByRole('button')
  await buy.click()
  const alert = actions.getByRole('alert')
  await expect(alert).toHaveText('Pembayaran tidak dapat dimulai. Silakan coba lagi.')
  await expect(alert).toBeInViewport({ ratio: 1 })
  await expect(buy).toBeInViewport({ ratio: 1 })
  await buy.click()
  await expect.poll(() => attempts).toBe(2)
})
