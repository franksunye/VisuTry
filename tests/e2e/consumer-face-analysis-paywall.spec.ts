import { test, expect } from '@playwright/test'

const TASK_ID = 'e2e-forensic-task-1'
const captureKey = 'visutry-paywall-e2e-capture'

function assertRevenueTestIsolation() {
  if (process.env.NODE_ENV !== 'test' || process.env.ENABLE_MOCKS !== 'true' || process.env.TEST_MODE !== 'true') {
    throw new Error('Revenue Critical E2E requires NODE_ENV=test, ENABLE_MOCKS=true, and TEST_MODE=true')
  }

  const configuredBaseUrl = process.env.PLAYWRIGHT_BASE_URL
  if (!configuredBaseUrl) return

  const baseUrl = new URL(configuredBaseUrl)
  if (!['127.0.0.1', 'localhost'].includes(baseUrl.hostname) || !['3001', '3002'].includes(baseUrl.port)) {
    throw new Error(`Revenue Critical E2E refuses non-local base URL: ${configuredBaseUrl}`)
  }
}

test.beforeAll(() => {
  assertRevenueTestIsolation()
})

const sessionFixture = {
  expires: '2099-01-01T00:00:00.000Z',
  user: {
    id: 'e2e-forensic-user',
    name: 'Forensic User',
    email: 'forensic@example.test',
    image: null,
    role: 'USER',
    freeTrialsUsed: 1,
    creditsPurchased: 0,
    creditsUsed: 0,
    isPremium: false,
    isPremiumActive: false,
    remainingTrials: 0,
    premiumUsageCount: 0,
    premiumExpiresAt: null,
    currentSubscriptionType: null,
  },
}

const taskFixture = {
  success: true,
  data: {
    id: TASK_ID,
    status: 'completed',
    userImageUrl: '',
    detectedShape: 'oval',
    confidence: 0.92,
    basicResult: {
      faceShape: 'oval',
      faceShapeDisplayName: 'Oval Face',
      confidence: 0.92,
      summary: 'A balanced face shape.',
      keyFeatures: ['Balanced proportions', 'Soft jawline'],
    },
    fullResult: null,
    lockedTeaser: {
      bestFrames: ['Round frames', 'Aviator frames'],
      framesToAvoid: ['Very narrow frames'],
    },
    reportUnlocked: false,
    createdAt: '2026-08-21T00:00:00.000Z',
    progress: 100,
  },
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{"events":[]}')
    const save = () => localStorage.setItem(key, JSON.stringify(state))
    const capture = (value: unknown) => {
      const eventArgs = Array.isArray(value)
        ? value
        : value && typeof value === 'object' && 'length' in value
          ? Array.from(value as ArrayLike<unknown>)
          : null
      if (eventArgs?.[0] === 'event') state.events.push(eventArgs)
      if (value && typeof value === 'object' && (value as { event?: string }).event) state.events.push(value)
      save()
    }

    window.dataLayer = window.dataLayer || []
    const originalPush = window.dataLayer.push.bind(window.dataLayer)
    window.dataLayer.push = (...values) => {
      values.forEach(capture)
      return originalPush(...values)
    }
    save()
  }, captureKey)

  await page.route('**/api/auth/session', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionFixture) })
  })
  await page.route(`**/api/face-analysis/${TASK_ID}`, async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(taskFixture) })
  })
})

test('@critical @revenue-critical @task-recovery restores a processing analysis after reload without another submission', async ({ page }, testInfo) => {
  const requests: Array<{ method: string; path: string; afterReload: boolean }> = []
  let afterReload = false
  let completeTask = false
  let sessionUpdates = 0
  const processingTask = {
    ...taskFixture,
    data: {
      ...taskFixture.data,
      status: 'processing',
      detectedShape: null,
      confidence: null,
      basicResult: null,
      lockedTeaser: null,
      progress: 25,
    },
  }

  // Mock every Face Analysis request, including any unintended submission:
  // this regression must never start an AI call or write a real task.
  await page.route('**/api/face-analysis/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    requests.push({ method: request.method(), path, afterReload })
    if (request.method() !== 'GET' || path !== `/api/face-analysis/${TASK_ID}`) {
      await route.fulfill({ status: 405, json: { success: false, error: 'Unexpected analysis request in recovery test' } })
      return
    }
    await route.fulfill({ status: 200, json: completeTask ? taskFixture : processingTask })
  })
  await page.route('**/api/auth/csrf', async (route) => {
    await route.fulfill({ status: 200, json: { csrfToken: 'e2e-task-recovery-csrf' } })
  })
  await page.route('**/api/auth/session', async (route) => {
    if (route.request().method() === 'POST') sessionUpdates += 1
    await route.fulfill({ status: 200, json: sessionFixture })
  })

  const taskUrl = `/en/face-analysis?taskId=${TASK_ID}`
  const analyzingButton = page.getByRole('button', { name: 'Analyzing...', exact: true })
  const reportHeading = page.getByRole('heading', { name: 'Your AI Face Shape Report', exact: true })

  await page.goto(taskUrl, { waitUntil: 'domcontentloaded' })
  // The first GET restores the saved task; the next one proves polling started.
  await expect.poll(() => requests.length).toBeGreaterThanOrEqual(2)
  await expect(analyzingButton).toBeVisible()
  await expect(analyzingButton).toBeDisabled()
  await expect(reportHeading).toHaveCount(0)
  expect(sessionUpdates).toBe(0)
  expect(new URL(page.url()).searchParams.get('taskId')).toBe(TASK_ID)

  afterReload = true
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => requests.filter((request) => request.afterReload).length).toBeGreaterThanOrEqual(2)
  await expect(analyzingButton).toBeVisible()
  await expect(analyzingButton).toBeDisabled()
  await expect(reportHeading).toHaveCount(0)
  expect(new URL(page.url()).searchParams.get('taskId')).toBe(TASK_ID)
  await page.screenshot({ path: testInfo.outputPath('processing-task-after-reload.png') })

  completeTask = true
  await expect(reportHeading).toBeVisible()
  await expect(page.getByRole('link', { name: /Unlock This Report/ })).toBeVisible()
  await expect(analyzingButton).toHaveCount(0)
  await expect.poll(() => sessionUpdates).toBe(1)
  expect(new URL(page.url()).searchParams.get('taskId')).toBe(TASK_ID)
  expect(requests.length).toBeGreaterThanOrEqual(5)
  expect(requests.every((request) => request.method === 'GET' && request.path === `/api/face-analysis/${TASK_ID}`)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('recovered-task-report.png') })
  await testInfo.attach('task-recovery-requests', {
    body: JSON.stringify({ requests, sessionUpdates }, null, 2),
    contentType: 'application/json',
  })
})

test('@critical @revenue-critical real locked report CTA opens paywall and starts checkout', async ({ page }, testInfo) => {
  let createSessionBody: Record<string, unknown> | null = null
  let createSessionCount = 0
  const analyticsConsoleEvents: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('face_report_') || message.text().includes('purchase_intent_clicked') || message.text().includes('begin_checkout')) {
      analyticsConsoleEvents.push(message.text())
    }
  })

  await page.route('**/api/payment/create-session', async (route) => {
    createSessionCount += 1
    createSessionBody = route.request().postDataJSON() as Record<string, unknown>
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          sessionId: 'cs_mock_e2e',
          url: `${new URL(page.url()).origin}/mock/checkout/cs_mock_e2e`,
        },
      }),
    })
  })

  await page.goto(`/en/face-analysis?taskId=${TASK_ID}`, { waitUntil: 'domcontentloaded' })
  const reportCta = page.getByRole('link', { name: /Unlock This Report/ })
  await expect(reportCta).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('locked-report-before-paywall.png') })

  await reportCta.scrollIntoViewIfNeeded()
  for (const name of ['face_report_preview_view', 'face_report_unlock_visible']) {
    await expect.poll(() => analyticsConsoleEvents.filter(item => item.includes(name)).length).toBe(1)
  }
  await reportCta.click()
  const dialog = page.getByRole('dialog', { name: 'Unlock your full eyewear report' })
  await expect(dialog).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('paywall-open.png') })

  if (testInfo.project.name.endsWith('mobile')) {
    await dialog.press('PageDown')
  }

  const button = dialog.getByRole('button', { name: 'Unlock for $2.99' })
  await expect(button).toBeVisible()
  await expect(button).toBeEnabled()

  const geometry = await page.evaluate(() => {
    const overlay = document.querySelector('[data-testid="conversion-paywall-overlay"]')
    const button = Array.from(overlay?.querySelectorAll('button') || []).find((node) => /Unlock for/.test(node.textContent || ''))
    const boundary = overlay?.previousElementSibling as (HTMLElement & { inert?: boolean }) | undefined
    const rect = button?.getBoundingClientRect()
    const hit = rect ? document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) : null
    return {
      viewport: { width: innerWidth, height: innerHeight },
      enabled: !!button && !button.disabled,
      focusable: !!button && button.tabIndex >= 0,
      pointerEvents: button ? getComputedStyle(button).pointerEvents : null,
      opacity: button ? getComputedStyle(button).opacity : null,
      inViewport: !!rect && rect.top >= 0 && rect.bottom <= innerHeight,
      hitSameButton: hit === button,
      boundaryInert: boundary?.inert === true,
      bodyOverflow: getComputedStyle(document.body).overflow,
    }
  })

  expect(geometry).toMatchObject({
    enabled: true,
    focusable: true,
    pointerEvents: 'auto',
    opacity: '1',
    inViewport: true,
    hitSameButton: true,
    boundaryInert: true,
    bodyOverflow: 'hidden',
  })

  await Promise.all([
    page.waitForURL(/\/mock\/checkout\/cs_mock_e2e/),
    button.click(),
  ])
  await expect.poll(() => createSessionCount).toBe(1)
  expect(createSessionBody).toEqual(expect.objectContaining({
    productType: 'CREDITS_PACK',
    unlockTaskId: TASK_ID,
    locale: 'en',
  }))
  const submittedBody = createSessionBody as unknown as Record<string, unknown>
  expect(String(submittedBody.successUrl)).toContain(`conversion_task_id=${TASK_ID}`)
  expect(String(submittedBody.cancelUrl)).toContain(`conversion_task_id=${TASK_ID}`)

  expect(analyticsConsoleEvents.some((event) => event.includes('purchase_intent_clicked'))).toBe(true)
  expect(analyticsConsoleEvents.some((event) => event.includes('begin_checkout'))).toBe(true)
})

test('@revenue-critical archived report reopens without a photo, checkout or trial request', async ({ page }, testInfo) => {
  const calls: string[] = []
  const events: string[] = []
  page.on('request', req => {
    if (/\/photo(?:\?|$)|\/top-picks-try-on|\/payment\/create-session/.test(req.url())) calls.push(req.url())
  })
  page.on('console', msg => { if (msg.text().includes('face_report_')) events.push(msg.text()) })
  await page.route(`**/api/face-analysis/${TASK_ID}`, route => route.fulfill({ json: {
    success: true, data: {
      ...taskFixture.data, reportUnlocked: true, photoExpired: true, lockedTeaser: null,
      fullResult: { overview: { summary: 'Saved report summary' }, frameRecommendations: [], metrics: [] },
    },
  } }))
  await page.goto(`/en/face-analysis?taskId=${TASK_ID}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Photo expired. Your report remains unlocked.')).toBeVisible()
  await expect(page.getByText('Saved report summary').first()).toBeVisible()
  await expect(page.getByTestId('face-analysis-primary-unlock')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Try.*Top Picks/i })).toHaveCount(0)
  await expect.poll(() => events.filter(e => e.includes('face_report_unlocked_view')).length).toBe(1)
  expect(events.some(e => e.includes('face_report_preview_view'))).toBe(false)
  expect(calls).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('archived-report.png') })
})

test('@revenue-critical failed report checkout keeps the dialog recoverable and records dismissal', async ({ page }) => {
  const events: string[] = []
  page.on('console', msg => { if (msg.text().includes('face_report_')) events.push(msg.text()) })
  await page.route('**/api/payment/create-session', route => route.fulfill({
    status: 503, json: { success: false, error: 'Synthetic error' },
  }))
  await page.goto(`/en/face-analysis?taskId=${TASK_ID}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: /Unlock This Report/ }).click()
  const dialog = page.getByRole('dialog')
  const checkout = dialog.getByTestId('conversion-paywall-action-bar').getByRole('button')
  await checkout.click()
  await expect(dialog.getByRole('alert')).toBeVisible()
  await expect(checkout).toBeEnabled()
  await dialog.press('Escape')
  await expect(dialog).toHaveCount(0)
  for (const name of ['face_report_checkout_failed', 'face_report_paywall_dismissed']) {
    await expect.poll(() => events.filter(e => e.includes(name)).length).toBe(1)
  }
  expect(events.some(e => e.includes('Synthetic error'))).toBe(false)
})

const locales = process.env.FULL_PLAN_MATRIX
  ? ['en', 'id', 'ja', 'ar', 'fr', 'pt', 'es', 'de', 'ru']
  : ['en', 'id', 'ja']

for (const locale of locales) {
  test(`@revenue-critical ${locale} report entries share one order, recover after failure and preserve the task`, async ({ page }, info) => {
    const mobile = info.project.name.endsWith('mobile')
    const measured = locale === 'id'
    const viewports = mobile ? [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932]] : [[1366, 768], [1440, 900]]
    const checkout: Record<string, unknown>[] = []
    await page.route(`**/api/face-analysis/${TASK_ID}`, route => route.fulfill({
      json: { success: true, data: {
        ...taskFixture.data,
        basicResult: { ...taskFixture.data.basicResult, analysisSource: measured ? 'algorithm-only' : 'ai-assisted',
          summary: 'A long report summary with more information about frame width and proportions. '.repeat(4) },
        lockedTeaser: { bestFrames: ['Browline', 'Aviator'], framesToAvoid: ['Narrow'], hasRankedAdvice: true },
      } },
    }))
    await page.route('**/api/payment/create-session', route => {
      checkout.push(route.request().postDataJSON())
      return checkout.length === 1
        ? route.fulfill({ status: 503, json: { success: false, error: 'technical detail' } })
        : route.fulfill({ json: { success: true, data: {
          sessionId: 'cs_mock_footer', url: new URL('/mock/checkout/cs_mock_footer', page.url()).href,
        } } })
    })
    await page.route('**/mock/checkout/cs_mock_footer', route => route.fulfill({ body: 'Mock checkout' }))
    await page.goto(`/${locale}/face-analysis?taskId=${TASK_ID}`, { waitUntil: 'domcontentloaded' })
    const primary = page.getByTestId('face-analysis-primary-unlock').getByRole('link')
    const bottom = page.getByTestId('face-analysis-bottom-unlock').getByRole('link')
    await expect(primary).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(bottom).toHaveAttribute('href', `/${locale}/pricing?source=face-analysis-unlock&taskId=${TASK_ID}`)
    expect(await primary.getAttribute('href')).toBe(await bottom.getAttribute('href'))
    const hit = (el: Element) => {
      const b = el.getBoundingClientRect()
      return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth &&
        el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))
    }
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => primary.evaluate(hit), { message: `primary at ${width}x${height}` }).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    if (mobile) await page.setViewportSize({ width: 320, height: 568 })
    const tap = (el: typeof primary) => mobile ? el.tap() : el.click()
    await tap(primary)
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.goBack()
    await expect(dialog).toHaveCount(0)
    expect(checkout).toHaveLength(0)
    await bottom.scrollIntoViewIfNeeded()
    await tap(bottom)
    const bar = dialog.getByTestId('conversion-paywall-action-bar')
    await expect(bar).toHaveAttribute('data-report-entry', 'bottom')
    if (measured) await expect(dialog).toContainText('Tanpa analisis AI baru')
    const pay = bar.getByRole('button')
    await tap(pay)
    const alert = bar.getByRole('alert')
    await expect(alert).toBeVisible()
    await expect(alert).not.toContainText('technical detail')
    if (mobile) {
      await dialog.evaluate(el => { el.scrollTop = el.scrollHeight })
      await expect.poll(() => dialog.getByRole('link').evaluate(hit)).toBe(true)
    }
    await expect.poll(() => alert.evaluate(hit)).toBe(true)
    await expect.poll(() => pay.evaluate(hit)).toBe(true)
    await expect(pay).toBeEnabled()
    await page.screenshot({ path: info.outputPath(`report-retry-${locale}.png`) })
    await Promise.all([page.waitForURL(/\/mock\/checkout\/cs_mock_footer/), tap(pay)])
    expect(checkout).toHaveLength(2)
    for (const order of checkout) {
      expect(order).toMatchObject({ productType: 'CREDITS_PACK', locale, unlockTaskId: TASK_ID })
      for (const url of [order.successUrl, order.cancelUrl]) {
        expect(new URL(String(url)).searchParams.get('conversion_task_id')).toBe(TASK_ID)
      }
    }
    const events = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).events as Array<{
      event: string; report_entry?: string; intent_type?: string
    }>, captureKey)
    expect(events.filter(e => e.event === 'purchase_intent_clicked' && e.intent_type === 'face_analysis_unlock')
      .map(e => e.report_entry)).toEqual(['primary', 'bottom'])
    expect(events.filter(e => e.event === 'begin_checkout').map(e => e.report_entry)).toEqual(['bottom'])
  })
}
