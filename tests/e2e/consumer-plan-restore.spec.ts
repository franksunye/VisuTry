import { expect, test } from '@playwright/test'
import { guardIsolation, paidSession, spentSession } from '../fixtures/consumer-first-session'

test.beforeAll(guardIsolation)

// A full-plan purchase never authorizes an automatic billable submission.
// The direct, verified single-look purchase is covered by consumer-credit-return.
for (const width of [430, 1440]) {
  for (const flow of ['try_on', 'frame_compare', 'face_analysis_start']) {
    test(`@consumer-release ${width} ${flow} restores the draft through Pricing`, async ({ page, baseURL }) => {
      if (!baseURL || !/^http:\/\/(localhost|127\.0\.0\.1):300[12]\/?$/.test(baseURL)) throw Error('Local Mock only')
      const origin = new URL(baseURL).origin
      const compare = flow === 'frame_compare'
      const analysis = flow === 'face_analysis_start'
      const path = analysis ? '/en/face-analysis' : compare ? '/en/try-on/glasses/compare' : '/en/try-on/glasses'
      const input = analysis ? '#advisor-photo' : compare ? '#compare-photo' : '#try-on-user-photo'
      const user = compare ? { ...spentSession, user: { ...spentSession.user, creditsPurchased: 2, remainingTrials: 2 } } : spentSession
      const orders: { successUrl: string; productType: string }[] = []
      let submissions = 0
      let confirmed = false
      await page.setViewportSize({ width, height: width === 430 ? 932 : 900 })
      await page.route('**/*', async route => {
        const req = route.request()
        const url = new URL(req.url())
        if (url.origin !== origin || /^\/(mediapipe|_next\/image)/.test(url.pathname)) return route.abort()
        if (url.pathname === '/mock/checkout') return route.fulfill({ contentType: 'text/html', body: 'Local checkout' })
        if (!url.pathname.startsWith('/api/')) return route.continue()
        const send = (json: unknown) => route.fulfill({ json })
        switch (url.pathname) {
          case '/api/auth/session': return send(confirmed ? paidSession : user)
          case '/api/auth/csrf': return send({ csrfToken: 'local' })
          case '/api/try-on/pending-tasks': return send([])
          case '/api/payment/create-session':
            orders.push(req.postDataJSON())
            return send({ success: true, data: { sessionId: 'cs_local', url: origin + '/mock/checkout' } })
          case '/api/payment/conversion':
            confirmed = true
            return send({ success: true, status: 'completed', data: { transactionId: 'cs_local', productType: 'CREDITS_PACK' } })
        }
        if (req.method() === 'POST' && /^\/api\/(face-analysis|try-on)\//.test(url.pathname)) submissions++
        return send({ success: true, data: null })
      })
      await page.goto(path)
      const catalog = page.locator('#all-frames')
      if (compare) {
        await catalog.getByRole('button', { name: 'Clear', exact: true }).click()
        for (const name of ['Geometric', 'Oval']) await catalog.getByRole('button', { name, exact: true }).click()
      }
      await page.locator(input).setInputFiles('public/assets/face-analysis/model-face-square-report.jpg')
      if (flow === 'try_on') await page.locator('#try-on-item-photo').setInputFiles('public/assets/glasses-presets/round-classic.jpg')
      if (analysis) await page.locator('[data-analysis-start]').first().click()
      else {
        await page.getByRole('link', { name: compare ? 'Add credits' : 'View Plans', exact: true }).first().click()
        await page.getByTestId('conversion-paywall-overlay').locator('a[href*="pricing"]').click()
      }
      await page.getByRole('button', { name: 'Buy Credits Pack', exact: true }).click()
      await page.waitForURL('**/mock/checkout')
      expect(orders).toHaveLength(1)
      expect(orders[0].productType).toBe('CREDITS_PACK')
      expect(orders[0]).not.toHaveProperty('unlockTaskId')
      const target = new URL(orders[0].successUrl.replace('{CHECKOUT_SESSION_ID}', 'cs_local'))
      expect(target.origin + target.pathname).toBe(origin + path)
      expect(target.searchParams.get('conversion')).toBe(flow)
      await page.goto(target.href)
      await expect.poll(() => page.locator(input).evaluate(el => (el as HTMLInputElement).files?.length)).toBe(1)
      if (compare) await expect(catalog.locator('[aria-pressed=true]')).toHaveText(['Geometric', 'Oval'])
      if (flow === 'try_on') {
        await expect.poll(() => page.locator('#try-on-item-photo').evaluate(el => (el as HTMLInputElement).files?.length)).toBe(1)
      }
      await expect.poll(() => new URL(page.url()).searchParams.has('payment')).toBe(false)
      expect(confirmed).toBe(true)
      expect(submissions).toBe(0)
    })
  }
}
