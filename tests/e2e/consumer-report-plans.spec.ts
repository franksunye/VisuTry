import { expect, test } from '@playwright/test'
import { guardIsolation, lockedTask, paidSession, spentSession, TASK_ID, unlockedTask } from '../fixtures/consumer-first-session'

const offers = ['CREDITS_PACK', 'PREMIUM_MONTHLY', 'PREMIUM_YEARLY']
const labels = {
  en: ['Buy Credits Pack', 'Start Monthly Subscription', 'Start Annual Subscription'],
  id: ['Beli paket kredit', 'Langganan bulanan', 'Langganan tahunan'],
  ja: ['クレジットパックを購入', '月間プランに登録', '年間プランに登録'],
}

type Order = { productType: string; unlockTaskId?: string; successUrl: string; cancelUrl: string }
test.beforeAll(guardIsolation)

// Always start from the report. Opening a pre-populated pricing URL would
// completely miss the loss of intent at the secondary paywall link.
for (const mobile of [false, true]) {
  test.describe(mobile ? '430 touch' : '1440 desktop', () => {
    test.use({ isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
      viewport: mobile ? { width: 430, height: 932 } : { width: 1440, height: 900 } })
    for (const unlock of [true, false]) {
      const flow = unlock ? 'face_analysis_unlock' : 'face_analysis_top_picks'
      for (const [index, locale] of (['en', 'id', 'ja'] as const).entries()) {
        for (const [offer, product] of offers.entries()) {
          // Cover all offers on each device and both journeys in the PR gate.
          // An exhaustive run also crosses each offer with every locale.
          if (!process.env.FULL_PLAN_MATRIX && offer !== (index + Number(mobile)) % 3) continue
          test(`@consumer-release ${flow} ${locale} ${product}`, async ({ page, baseURL }) => {
            test.setTimeout(100000)
            if (!baseURL || !/^http:\/\/(localhost|127\.0\.0\.1):300[12]\/?$/.test(baseURL)) throw Error('Local Mock only')
            const origin = new URL(baseURL).origin
            const report = '/' + locale + '/face-analysis'
            const orders: Order[] = []
            const id = 'cs_mock_report_plan'
            let paid = false
            let verified = 0
            let submissions = 0
            const subscription = offer > 0
            const session = subscription ? { ...spentSession, user: { ...spentSession.user, isPremium: true,
              isPremiumActive: true, remainingTrials: 90, currentSubscriptionType: product } } : paidSession
            await page.route('**/*', async route => {
              const request = route.request()
              const url = new URL(request.url())
              if (url.origin !== origin || url.pathname.startsWith('/_next/image')) return route.abort()
              if (url.pathname === '/mock/checkout') return route.fulfill({ contentType: 'text/html', body: 'Local checkout' })
              if (!url.pathname.startsWith('/api/')) return route.continue()
              const send = (json: unknown) => route.fulfill({ json })
              switch (url.pathname) {
                case '/api/auth/session': return send(paid ? session : spentSession)
                case '/api/auth/csrf': return send({ csrfToken: 'mock' })
                case '/api/face-analysis/' + TASK_ID:
                  return send(!unlock || (paid && orders[0]?.unlockTaskId === TASK_ID) ? unlockedTask : lockedTask)
                case '/api/payment/create-session':
                  orders.push(request.postDataJSON())
                  return send({ success: true, data: { sessionId: id, url: origin + '/mock/checkout' } })
                case '/api/payment/conversion':
                  verified++
                  return send(paid ? { success: true, status: 'completed', data: { productType: product, transactionId: id } }
                    : { status: 'failed' })
              }
              if (request.method() === 'POST' && /^\/api\/(face-analysis|try-on)\//.test(url.pathname)) submissions++
              return send({ success: true, data: null })
            })

            await page.goto(report + '?taskId=' + TASK_ID)
            const cta = unlock ? page.getByTestId('face-analysis-primary-unlock').locator('a')
              : page.locator('a[href*="source=face-analysis-top-picks"]')
            await cta.first().click()
            const plans = page.getByTestId('conversion-paywall-overlay').locator('a[href*="pricing"]')
            await expect(plans).toHaveAttribute('href', '/' + locale + '/pricing?source=' + flow.replace(/_/g, '-') + '&taskId=' + TASK_ID)
            if (mobile) await plans.tap()
            else await plans.click()
            await page.getByRole('button', { name: labels[locale][offer], exact: true }).click()
            await page.waitForURL('**/mock/checkout')
            expect(orders).toHaveLength(1)
            const order = orders[0]
            expect(order.productType).toBe(product)
            if (unlock) expect(order.unlockTaskId).toBe(TASK_ID)
            else expect(order).not.toHaveProperty('unlockTaskId')
            for (const target of [order.successUrl, order.cancelUrl]) {
              expect(new URL(target).origin).toBe(origin)
              expect(new URL(target).searchParams.get('taskId')).toBe(TASK_ID)
            }
            const success = order.successUrl.replace('{CHECKOUT_SESSION_ID}', id)
            expect(new URL(success).pathname).toBe(report)
            expect(new URL(success).searchParams.get('conversion')).toBe(flow)
            expect(new URL(success).searchParams.get('session_id')).toBe(id)

            // Exercise independent provider outcomes against the captured URLs.
            await page.goto(order.cancelUrl)
            if (unlock) {
              await expect(page.getByRole('button', { name: labels[locale][offer], exact: true })).toBeVisible()
              expect(new URL(page.url()).searchParams.get('source')).toBe('face-analysis-unlock')
            } else await expect(cta.first()).toBeVisible()
            expect(verified).toBe(0)
            await page.goto(success)
            await expect.poll(() => verified).toBeGreaterThan(0)
            await expect(cta.first()).toBeVisible()
            await expect.poll(() => new URL(page.url()).searchParams.has('payment')).toBe(false)
            expect(submissions).toBe(0)

            paid = true
            const reads = verified
            await page.goto(success)
            await expect.poll(() => verified).toBeGreaterThan(reads)
            await expect(page.locator('#recommendations')).toBeVisible()
            await expect.poll(() => new URL(page.url()).searchParams.has('payment')).toBe(false)
            await expect(cta).toHaveCount(0)
            expect(new URL(page.url()).searchParams.get('taskId')).toBe(TASK_ID)
            expect(orders).toHaveLength(1)
            expect(submissions).toBe(0)
          })
        }
      }
    }
  })
}
