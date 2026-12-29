import { expect, test } from '@playwright/test'

// In contrast to report unlocking, this order must not attach a report ID.
// Exercise the real IndexedDB restore and checkout cancellation on localhost.
for (const width of [390, 1440]) {
  test(`@consumer-release ${width}: credits preserve both uploads and resume only after verification`, async ({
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
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    const id = 'cs_mock_pair'
    const requests: { productType: string; unlockTaskId?: string; successUrl: string; cancelUrl: string }[] = []
    let attempts = 0
    let verified = false
    let submissions = 0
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
          return route.fulfill({
            json: {
              success: true,
              data: {
                taskId: 'test-result',
                status: 'completed',
                resultImageUrl: '/assets/face-analysis/model-face-square-report.jpg',
              },
            },
          })
        default:
          return route.fulfill({ json: { success: false } })
      }
    })
    await page.goto('/en/try-on/glasses')
    await page
      .locator('#try-on-user-photo')
      .setInputFiles('public/assets/face-analysis/model-face-square-report.jpg')
    await page.locator('#try-on-item-photo').setInputFiles('public/assets/glasses-presets/round-classic.jpg')
    const start = page.getByRole('link', { name: 'View Plans', exact: true }).first()
    await start.click()
    const modal = page.getByRole('dialog', { name: 'Keep trying' })
    await expect(modal.getByText(/Credits only/)).toBeVisible()
    const buy = modal.getByRole('button', { name: 'Continue for $2.99' })
    await expect(buy).toBeInViewport()
    await buy.click()
    await expect(modal.getByRole('alert')).toHaveText('Mock checkout unavailable')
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
    await expect(page.getByText('Payment not completed', { exact: true })).toBeVisible()
    for (const input of ['#try-on-user-photo', '#try-on-item-photo']) {
      await expect.poll(() => page.locator(input).evaluate((el) => (el as HTMLInputElement).files?.length)).toBe(1)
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
    await expect(page.getByText('Download look', { exact: true })).toBeVisible()
    expect(submissions).toBe(1)
  })
}
