import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { guardIsolation, paidSession, TASK_ID, unlockedTask } from '../fixtures/consumer-first-session'

// This test begins after entitlement settlement. It never creates a checkout,
// generates an image, or uses a real account. Read paths are exercised in React.
test.beforeAll(guardIsolation)

for (const width of [1440, 430]) {
  test(`@consumer-release ${width}: reopen an unlocked report and download the saved try-on`, async ({ page, baseURL }, info) => {
    const origin = new URL(baseURL || 'about:blank')
    if (origin.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(origin.hostname)) {
      throw new Error('Revisit tests require a local Mock server')
    }
    await page.setViewportSize({ width, height: width === 430 ? 932 : 960 })
    const saved = { ...unlockedTask.data, userImageUrl: '/assets/consumer15/self.webp' }
    const resultId = 'consumer15-saved-look'
    const resultImageUrl = `/api/try-on/${resultId}/media/result`
    const result = await readFile('public/assets/consumer15/amber.webp')
    const look = {
      id: resultId, status: 'completed', type: 'GLASSES', createdAt: saved.createdAt,
      userImageUrl: saved.userImageUrl, resultImageUrl,
    }
    const blocked: string[] = []
    const reads: string[] = []

    await page.route('**/*', async route => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== origin.origin) return route.abort()
      const path = url.pathname
      if (!path.startsWith('/api/')) return route.continue()
      if (path === '/api/auth/session') return route.fulfill({ json: paidSession })
      if (request.method() !== 'GET') {
        blocked.push(request.method() + ' ' + path)
        return route.abort()
      }
      reads.push(path + url.search)
      const ok = (data: unknown) => route.fulfill({ json: { success: true, data } })
      if (path === '/api/user/balance') return ok(paidSession.user)
      if (path === '/api/face-analysis/history') return ok({ tasks: [saved] })
      if (path === '/api/face-analysis/' + TASK_ID) return ok(saved)
      if (path === '/api/face-analysis/top-picks-try-on') return ok(null)
      if (path === '/api/try-on/history') return ok({
        tasks: [look], pagination: { total: 1, totalPages: 1 },
        counts: { total: 1, completed: 1, pending: 0, processing: 0, failed: 0 },
      })
      if (path === resultImageUrl) return route.fulfill({
        body: result, contentType: 'image/webp', headers: { 'Cache-Control': 'private, no-store' },
      })
      return route.fulfill({ status: 404, json: { success: false } })
    })

    await page.goto('/en/dashboard', { waitUntil: 'domcontentloaded' })
    const reportUrl = '/en/face-analysis?taskId=' + TASK_ID
    const report = page.locator(`a[href="${reportUrl}"]`)
    await expect(report).toContainText('View full report')
    await expect(page.locator(`a[href="/en/share/${resultId}"]`)).toBeVisible()
    await page.screenshot({ path: info.outputPath('account.png'), fullPage: true })
    await report.click()
    await expect(page).toHaveURL(reportUrl)
    await expect(page.locator('#overview')).toContainText(saved.fullResult.overview.summary)
    await expect(page.getByText('Frames to Wear')).toBeVisible()
    await expect(page.getByTestId('face-analysis-primary-unlock')).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('report.png'), fullPage: true })

    await page.goBack({ waitUntil: 'domcontentloaded' })
    await expect(page).toHaveURL('/en/dashboard')
    await page.locator('a[href="/en/dashboard/history"]').last().click()
    await expect(page).toHaveURL('/en/dashboard/history')
    const card = page.locator('article').filter({ has: page.locator(`a[href="/en/share/${resultId}"]`) })
    await expect(card).toHaveCount(1)
    await card.scrollIntoViewIfNeeded()
    await expect.poll(() => card.locator('img').first().evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    await page.screenshot({ path: info.outputPath('history.png'), fullPage: true })
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      card.getByRole('button', { name: 'Download image' }).click(),
    ])
    expect(download.suggestedFilename()).toBe(`visutry-result-${resultId}.webp`)
    expect((await readFile(await download.path())).equals(result)).toBe(true)
    expect(reads).toEqual(expect.arrayContaining([
      '/api/face-analysis/history?page=1&limit=6', '/api/face-analysis/' + TASK_ID,
      '/api/try-on/history?page=1&limit=6', '/api/try-on/history?page=1&limit=12', resultImageUrl,
    ]))
    expect(blocked).toEqual([])
  })
}

test('@consumer-release ID mobile: compare only retries missing frames, saving a result never charges', async ({ page, baseURL }) => {
  const origin = new URL(baseURL || 'about:blank')
  if (origin.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(origin.hostname)) {
    throw new Error('Requires local Mock')
  }
  const { DEFAULT_TOP_PICK_PRESET_IDS, TOP_PICK_GLASSES_PRESETS } = await import('../../src/config/glasses-presets')
  const presets = DEFAULT_TOP_PICK_PRESET_IDS.map(id => TOP_PICK_GLASSES_PRESETS.find(p => p.id === id)!)
  const submitted: string[] = []
  let balance = 4
  let orders = 0
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin.origin) return route.abort()
    const path = url.pathname
    if (!path.startsWith('/api/')) return route.continue()
    const ok = (data: unknown) => route.fulfill({ json: { success: true, data } })
    if (path === '/api/auth/session') {
      return route.fulfill({ json: { ...paidSession, user: {
        ...paidSession.user, remainingTrials: balance, creditsUsed: 30 - balance,
      } } })
    }
    if (path === '/api/auth/csrf') return route.fulfill({ json: { csrfToken: 'mock' } })
    if (path === '/api/payment/create-session') orders++
    if (path === '/api/try-on/glasses/compare') return ok({ batchId: 'mock-four', presets })
    if (path === '/api/try-on/glasses/compare/frame') {
      const id = request.postDataBuffer()?.toString('latin1').match(/name="framePresetId"\r\n\r\n([^\r]+)/)?.[1]
      const preset = presets.find(p => p.id === id)
      if (!preset) return route.abort()
      submitted.push(preset.id)
      const fail = submitted.length === 2
      if (!fail) balance--
      return ok({ task: {
        preset, taskId: 'sample-' + submitted.length, status: fail ? 'failed' : 'completed',
        resultImageUrl: fail ? null : '/assets/consumer15/amber.webp',
        errorMessage: fail ? 'Generation failed' : null,
      } })
    }
    return ok(null)
  })
  await page.goto('/id/try-on/glasses/compare')
  await page.locator('#compare-photo').setInputFiles('public/assets/consumer15/self.webp')
  await page.getByRole('button', { name: /^Try 4 Frames/ }).click()
  const retry = page.getByRole('button', { name: 'Coba lagi (1)' })
  await expect(retry).toBeEnabled({ timeout: 30000 })
  await expect(page.locator('[aria-label="Credits required"]')).not.toBeVisible()
  await expect(page.locator('img[alt$="try-on result"]')).toHaveCount(3)
  await retry.click()
  const looks = page.locator('img[alt$="try-on result"]')
  await expect(looks).toHaveCount(4)
  await expect(retry).toHaveCount(0)
  await expect(page.locator('[aria-label="Credits required"]')).not.toBeVisible()
  await looks.first().click()
  await page.getByRole('button', { name: 'Tutup pratinjau' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Unduh ' + presets[0].name, exact: true }).click(),
  ])
  expect(download.suggestedFilename()).toContain('sample-1')
  expect(submitted).toEqual([...DEFAULT_TOP_PICK_PRESET_IDS, presets[1].id])
  expect(orders).toBe(0)
})
