import { expect, test } from '@playwright/test'

for (const locale of ['en', 'ar', 'de', 'es', 'fr', 'id', 'ja', 'pt', 'ru']) {
  test(`consumer navigation is actionable on first click and retains /${locale}`, async ({ page, baseURL }) => {
    if (!baseURL || !/^http:\/\/(127\.0\.0\.1|localhost):300[12]\/?$/.test(baseURL)
        || process.env.ENABLE_MOCKS !== 'true' || process.env.TEST_MODE !== 'true') {
      throw new Error('Local Mock required')
    }
    const writes: string[] = []
    await page.route('**/*', route => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== new URL(baseURL).origin) return route.abort()
      if (request.method() === 'POST' && !url.pathname.startsWith('/api/analytics/')) {
        writes.push(url.pathname)
        return route.abort()
      }
      return route.continue()
    })
    await page.setViewportSize({ width: 430, height: 932 })
    await page.goto('/' + locale, { waitUntil: 'domcontentloaded' })
    const header = page.locator('.vt-mast')
    const toggle = header.locator('.vt-toggle')
    const verifyLinks = async (selector: string) => {
      const links = header.locator(selector + ' a')
      await expect(links.first()).toBeVisible()
      const hrefs = await links.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))
      expect(hrefs.length).toBeGreaterThanOrEqual(3)
      for (const href of hrefs) expect(href).toMatch(new RegExp('^/' + locale + '/'))
    }
    await toggle.click()
    await verifyLinks('#vt-links')
    await page.keyboard.press('Escape')
    await expect(toggle).toBeFocused()
    await toggle.click()
    await header.locator('#vt-links button').click()
    await verifyLinks('dialog[open]')
    await page.keyboard.press('Escape')
    await expect(header.locator('dialog')).not.toBeVisible()
    await page.setViewportSize({ width: 1440, height: 960 })
    await verifyLinks('nav')
    expect(writes).toEqual([])
  })
}
