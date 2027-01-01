import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { freeSession, guardIsolation } from '../fixtures/consumer-first-session'
import { TOP_PICK_GLASSES_PRESETS } from '../../src/config/glasses-presets'

test.beforeAll(guardIsolation)

const cases = [
  ['en', 390, 'success'], ['en', 1440, 'plan'], ['id', 390, 'cancelled'], ['id', 1440, 'success'],
  ['ja', 375, 'failed'], ['ja', 1440, 'cancelled'], ['es', 390, 'success'], ['de', 1440, 'failed'],
  ['ar', 375, 'success'], ['fr', 390, 'cancelled'], ['ru', 390, 'success'], ['pt', 1440, 'success'],
  ['es', 1440, 'cancelled'], ['pt', 390, 'success'], ['ar', 1440, 'failed'],
  ['de', 390, 'success'], ['fr', 1440, 'success'], ['ru', 1440, 'cancelled'],
  ['en', 390, 'pending'], ['en', 1440, 'missing'], ['en', 390, 'cancelled'],
  ['en', 375, 'retry'], ['en', 1440, 'balance'], ['id', 390, 'success'],
] as const

for (const [locale, width, mode] of cases) {
  test.describe(`${locale} ${width} ${mode}`, () => {
    const mobile = width < 600
    test.use({ isMobile: mobile, hasTouch: mobile })
    test(`@consumer-release second frame ${locale} ${width} ${mode}`, async ({ page, baseURL }, info) => {
      const origin = new URL(baseURL!)
      if (!['127.0.0.1', 'localhost'].includes(origin.hostname)) throw Error('Local Mock only')
      await page.setViewportSize({ width, height: width === 375 ? 667 : width === 390 ? 844 : 900 })
      const orders: { productType: string; successUrl: string; cancelUrl: string }[] = []
      const requests: string[][] = []
      const funnel: string[] = []
      const dispatched: string[] = []
      const balanceOnly = mode === 'balance' || mode === 'retry'
      let balance = balanceOnly ? 2 : 1
      let paid = false
      let settled = 0
      const api = '/api/try-on/glasses/compare'
      await page.addInitScript(() => { window.dataLayer = [] })
      await page.route('**/*', async route => {
        const req = route.request()
        const url = new URL(req.url())
        if (url.origin !== origin.origin) return route.abort()
        const path = url.pathname
        if (path === '/mock/checkout') return route.fulfill({ contentType: 'text/html', body: 'Mock checkout' })
        if (!path.startsWith('/api/')) return route.continue()
        const send = (json: unknown) => route.fulfill({ json })
        const ok = (data: unknown) => send({ success: true, data })
        if (path === '/api/analytics/consumer-funnel') {
          funnel.push(req.postDataJSON().event_name)
          return ok(null)
        }
        if (path === '/api/auth/session') return send({ ...freeSession, user: {
          ...freeSession.user, remainingTrials: balance, creditsPurchased: paid ? 30 : 0,
        } })
        if (path === '/api/auth/csrf') return send({ csrfToken: 'local' })
        if (path === '/api/try-on/pending-tasks') return send([])
        if (path === '/api/payment/create-session') {
          orders.push(req.postDataJSON())
          return ok({ sessionId: 'cs_second', url: origin.origin + '/mock/checkout' })
        }
        if (path === '/api/payment/conversion') {
          if (mode === 'failed') return send({ status: 'failed' })
          if (!paid) balance += 30
          paid = true
          return send({ status: 'completed', data: { transactionId: 'cs_second', productType: 'CREDITS_PACK' } })
        }
        if (path === '/api/try-on/first/media/result') {
          if (paid && mode === 'missing') return route.fulfill({ status: 404 })
          return route.fulfill({ contentType: 'image/webp', body: await readFile('public/assets/consumer15/amber.webp') })
        }
        const field = (name: string) => req.postDataBuffer()!.toString('latin1')
          .split('name="' + name + '"\r\n\r\n')[1]?.split('\r\n')[0]
        if (path === api) {
          const ids: string[] = JSON.parse(field('framePresetIds'))
          requests.push(ids)
          return ok({ batchId: 'batch-' + requests.length, presets: TOP_PICK_GLASSES_PRESETS.filter(p => ids.includes(p.id)) })
        }
        if (path === api + '/frame') {
          const id = field('framePresetId')
          dispatched.push(id)
          const failed = mode === 'retry' && dispatched.length === 2
          if (!failed) { balance--; settled++ }
          return ok({ task: {
            preset: TOP_PICK_GLASSES_PRESETS.find(p => p.id === id),
            taskId: settled === 1 && !failed ? 'first' : 'second',
            status: failed ? 'failed' : 'completed',
            resultImageUrl: failed ? null : settled === 1 ? '/api/try-on/first/media/result' : '/assets/consumer15/noir.webp',
          } })
        }
        return ok(null)
      })
      await page.goto('/' + locale + '/try-on/glasses/compare')
      if (balanceOnly) {
        const catalog = page.locator('#all-frames')
        await catalog.getByRole('button', { name: 'Clear', exact: true }).click()
        await catalog.getByRole('button', { name: 'Rectangle', exact: true }).click()
      }
      await page.locator('#compare-photo').setInputFiles('public/assets/consumer15/self.webp')
      await page.getByRole('button', { name: /^Try 1 Frame/ }).first().click()
      const images = page.locator('img[alt$="try-on result"]')
      await expect(images).toHaveCount(1)
      const add = page.getByTestId('compare-another')
      await expect(add).toBeVisible()
      await images.first().evaluate((img: HTMLImageElement) => img.decode())
      await page.screenshot({ path: info.outputPath('first.png') })
      if (mobile) await add.tap()
      else await add.click()
      const options = page.getByTestId('second-frame').locator('[aria-pressed]')
      await expect(options).toHaveCount(TOP_PICK_GLASSES_PRESETS.length - 1)
      const choice = await options.first().innerText()
      expect(await options.first().evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true)
      if (mobile) await options.first().tap()
      else await options.first().click()
      expect(requests).toHaveLength(1)
      const buy = page.getByTestId('buy-second')
      const confirm = page.getByTestId('confirm-second')
      if (!balanceOnly) {
        await expect(buy).toHaveAttribute('data-required-credits', '1')
        await buy.scrollIntoViewIfNeeded()
        await page.screenshot({ path: info.outputPath('choose.png') })
        if (mobile) await buy.tap()
        else await buy.click()
        const modal = page.getByTestId('conversion-paywall-overlay')
        if (mode === 'plan') {
          await modal.locator('a[href*="pricing"]').click()
          await page.getByRole('button', { name: 'Buy Credits Pack', exact: true }).click()
        } else {
          await modal.locator('[data-checkout-actions]').getByRole('button').click()
        }
        await page.waitForURL('**/mock/checkout')
        expect(orders).toHaveLength(1)
        expect(orders[0].productType).toBe('CREDITS_PACK')
        expect(orders[0]).not.toHaveProperty('unlockTaskId')
        const target = new URL((mode === 'cancelled' ? orders[0].cancelUrl : orders[0].successUrl)
          .replace('{CHECKOUT_SESSION_ID}', 'cs_second'))
        expect(target.origin).toBe(origin.origin)
        expect(target.searchParams.get('conversion')).toBe('frame_compare')
        if (mode === 'pending') target.searchParams.delete('session_id')
        await page.goto(target.href)
        if (mode === 'missing') {
          await expect(page.locator('main [role=alert]')).toBeVisible()
          await expect(confirm).toHaveCount(0)
          expect(dispatched).toHaveLength(1)
          return
        }
        await expect(page.getByTestId('second-frame').locator('[aria-pressed=true]')).toHaveText(choice)
        await expect(images).toHaveCount(1)
        if (mode === 'pending') {
          await expect(confirm).toHaveCount(0)
          expect(paid).toBe(false)
          await page.reload()
          await expect(page.getByTestId('second-frame')).toBeVisible()
          expect(dispatched).toHaveLength(1)
          expect(orders).toHaveLength(1)
          return
        }
        await expect.poll(() => new URL(page.url()).searchParams.has('payment')).toBe(false)
        expect(dispatched).toHaveLength(1)
        if (mode === 'cancelled' || mode === 'failed') {
          await expect(buy).toBeVisible()
          expect(paid).toBe(false)
          await page.reload()
          await expect(page.locator('#compare-photo')).toBeAttached()
          expect(dispatched).toHaveLength(1)
          return
        }
        expect(paid).toBe(true)
      }
      await expect(confirm).toBeEnabled()
      await confirm.evaluate(el => { (el as HTMLButtonElement).click(); (el as HTMLButtonElement).click() })
      if (mode === 'retry') {
        await page.getByRole('button', { name: /Retry Failed/ }).click()
        expect(dispatched[1]).toBe(dispatched[2])
      }
      await expect(images).toHaveCount(2)
      await expect(images.first()).toHaveAttribute('src', '/api/try-on/first/media/result')
      await expect.poll(() => page.evaluate(() => window.dataLayer?.filter((e: any) => e.event === 'compare_pair_ready').length)).toBe(1)
      await images.last().evaluate((img: HTMLImageElement) => img.decode())
      await expect.poll(() => funnel.filter(event => event === 'compare_pair_ready').length).toBe(1)
      for (const event of ['compare_first_ready', 'compare_second_opened', 'compare_second_selected',
        'compare_second_submitted', 'comparison_created', 'comparison_completed']) {
        expect(funnel.filter(name => name === event), event).toHaveLength(1)
      }
      if (!balanceOnly) {
        for (const event of ['compare_second_checkout', 'compare_second_return', 'checkout_task_completed_10m']) {
          await expect.poll(() => funnel.filter(name => name === event).length, { message: event }).toBe(1)
        }
      }
      await page.screenshot({ path: info.outputPath('pair.png') })
      expect(requests).toEqual([[dispatched[0]], [dispatched[1]]])
      expect(dispatched[0]).not.toBe(dispatched[1])
      expect(settled).toBe(2)
      expect(orders).toHaveLength(balanceOnly ? 0 : 1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    })
  })
}
