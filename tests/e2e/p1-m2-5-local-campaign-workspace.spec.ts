import { expect, test, type APIResponse } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { storeCampaignPublicHtmlCacheTag } from '../../cloudflare-router/store-campaign-public-html'

const isLocalCampaignRun = process.env.NODE_ENV === 'test'
  && process.env.APP_ENV === 'local'
  && process.env.ENABLE_MOCKS === 'true'
  && process.env.TEST_MODE === 'true'
  && process.env.P1_M2_5_LOCAL_CAMPAIGN_E2E === '1'
  && /^local:(127\.0\.0\.1|localhost|::1):\d+\/[A-Za-z0-9_-]+$/.test(process.env.VISUTRY_DATABASE_IDENTITY || '')
  && isLocalLoopbackBaseUrl(process.env.PLAYWRIGHT_BASE_URL || '')

function isLocalLoopbackBaseUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:'
      && ['127.0.0.1', 'localhost', '::1'].includes(url.hostname.replace(/^\[|\]$/g, ''))
      && Number(url.port) >= 3000
      && Number(url.port) <= 3999
      && url.pathname === '/'
      && !url.search && !url.hash
  } catch {
    return false
  }
}

type ApiEnvelope<T> = { success?: boolean; data?: T; error?: string; message?: string }

async function readApi<T>(response: APIResponse, expectedStatus: number, action: string): Promise<T> {
  const body = await response.json() as ApiEnvelope<T>
  expect(response.status(), `${action}: ${body.message || body.error || 'unexpected response'}`).toBe(expectedStatus)
  expect(body.success, action).toBe(true)
  return body.data as T
}

test.describe('P1-M2.5 Local Campaign workspace', () => {
  test('runs real Local draft, preview, entitlement, publish, live edit and archive journeys', async ({ page }) => {
    // This expanded lifecycle journey captures 20 browser states and exercises
    // both the merchant flow and archived public experience. Keep its budget
    // finite but independent of the repository-wide 60s default.
    test.setTimeout(120_000)
    test.skip(!isLocalCampaignRun, 'Run npm run merchant:local:campaign:e2e against the guarded Local PostgreSQL environment.')

    const browserErrors: string[] = []
    const localDevTransportWarnings: string[] = []
    const serverErrors: Array<{ status: number; url: string }> = []
    const clientErrorResponses: Array<{ status: number; url: string }> = []
    const networkConsoleErrors: string[] = []
    page.on('pageerror', (error) => browserErrors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') {
        if (message.text().startsWith('Failed to load resource:')) networkConsoleErrors.push(message.text())
        else if (message.text().includes('/_next/webpack-hmr') && message.text().includes('ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS')) localDevTransportWarnings.push(message.text())
        else browserErrors.push(message.text())
      }
    })
    page.on('response', (response) => {
      if (response.status() >= 500) serverErrors.push({ status: response.status(), url: response.url() })
      else if (response.status() >= 400) clientErrorResponses.push({ status: response.status(), url: response.url() })
    })

    const evidenceDir = process.env.ARCHIVED_CAMPAIGN_EVIDENCE_DIR || '/tmp/visutry-p1-m2-5-campaign-workspace'
    mkdirSync(evidenceDir, { recursive: true })
    const runId = Date.now().toString(36)
    const screenshots: string[] = []
    const screenshotMetrics: Array<{ screenshot: string; viewport: { width: number; height: number }; pageHeight: number; headerHeight: number | null; horizontalOverflow: boolean; documentWidth: number }> = []
    const journeyClicks = { homeToCampaignList: 0, createToPrivatePreview: 0 }
    const capture = async (name: string, fullPage = false) => {
      const path = `${evidenceDir}/${name}.png`
      await page.screenshot({ path, fullPage })
      screenshots.push(path)
      screenshotMetrics.push({
        screenshot: name,
        ...(await page.evaluate(() => ({
          viewport: { width: window.innerWidth, height: window.innerHeight },
          pageHeight: document.documentElement.scrollHeight,
          headerHeight: document.querySelector('header')?.getBoundingClientRect().height ?? null,
          horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
        }))),
      })
    }
    const prepareMerchant = async (merchantId: string, merchantSlug: string) => {
      const catalogEndpoint = `/api/merchant/${encodeURIComponent(merchantId)}/catalog`
      const sku = `LOCAL-M2-5-${merchantSlug.toUpperCase()}-${runId}`
      const lookupResponse = await page.request.get(`${catalogEndpoint}?readiness=all&limit=100&search=${encodeURIComponent(sku)}`)
      const lookup = await readApi<{ items: Array<{ id: string; name: string; sku: string | null }>; nextCursor: string | null }>(lookupResponse, 200, 'Read Local QA Catalog fixture')
      let frame = lookup.items.find((item) => item.sku === sku)
      if (!frame) {
        const importResponse = await page.request.post(catalogEndpoint, {
          data: {
            approved: true,
            frames: [{
              sku,
              name: `Local Campaign Frame ${merchantSlug}`,
              brand: 'Local QA',
              imageUrl: '/assets/glasses-presets/large-round-classic.jpg',
              productUrl: `${process.env.PLAYWRIGHT_BASE_URL}/local/campaign-product/${merchantSlug}`,
              price: 12900,
              currency: 'USD',
              shape: 'round',
              source: 'MANUAL',
              enrichmentStatus: 'NOT_REQUIRED',
            }],
          },
        })
        await readApi<unknown>(importResponse, 200, 'Create Local Campaign Catalog fixture')
        const refreshedResponse = await page.request.get(`${catalogEndpoint}?readiness=READY&limit=100&search=${encodeURIComponent(sku)}`)
        const refreshed = await readApi<{ items: Array<{ id: string; name: string; sku: string | null }> }>(refreshedResponse, 200, 'Verify ready Local Campaign product')
        frame = refreshed.items.find((item) => item.sku === sku)
      }
      expect(frame, `A ready Local Catalog product exists for ${merchantSlug}`).toBeTruthy()

      const storeEndpoint = `/api/merchant/${encodeURIComponent(merchantId)}/store`
      const storeResponse = await page.request.get(storeEndpoint)
      const storeData = await readApi<{ store: { id: string; status: string } | null }>(storeResponse, 200, 'Read Local TEST Store')
      let store = storeData.store
      if (!store) {
        const createResponse = await page.request.post(storeEndpoint, { data: { name: `Local Campaign Store ${merchantSlug}` } })
        store = await readApi<{ id: string; status: string }>(createResponse, 200, 'Create Local private Store draft')
      }
      // A pre-existing Growth TEST tenant may already have an ACTIVE Store.
      // Do not edit its public Store or require a private draft preview just
      // to validate an independently configured Campaign.
      expect(['DRAFT', 'ACTIVE'], 'Supported Local QA Store lifecycle status').toContain(store.status)
      if (store.status === 'DRAFT') {
        const selectionResponse = await page.request.put(storeEndpoint, { data: { storeId: store.id, frameIds: [frame!.id] } })
        await readApi<unknown>(selectionResponse, 200, 'Select product in Local private Store')
      }
      return { productName: frame!.name, frameId: frame!.id, sku, storeStatus: store.status }
    }
    const completePrivateStorePreview = async (merchantId: string) => {
      await page.goto(`/en/merchant?merchantId=${encodeURIComponent(merchantId)}`, { waitUntil: 'networkidle' })
      const milestone = page.waitForResponse((response) => response.url().includes(`/api/merchant/${merchantId}/activation-events`)
        && response.request().method() === 'POST'
        && response.request().postData()?.includes('merchant_store_previewed') === true)
      await page.locator('#store').getByRole('button', { name: 'Preview your Store' }).first().click()
      await milestone
      await expect(page.getByText('Private draft preview', { exact: true })).toBeVisible()
    }
    const signIn = async (email: string, qaIdentity: 'clean' | 'existing') => {
      await page.context().clearCookies()
      const csrfResponse = await page.request.get('/api/auth/csrf')
      const { csrfToken } = await csrfResponse.json() as { csrfToken: string }
      const callbackResponse = await page.request.post('/api/auth/callback/mock-credentials', {
        form: { email, qaIdentity, type: 'free', csrfToken, callbackUrl: '/en/merchant', json: 'true' },
      })
      expect(callbackResponse.ok(), 'Local mock Credentials authentication succeeds').toBeTruthy()
      await page.goto('/en/merchant', { waitUntil: 'networkidle' })
    }

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/en/business', { waitUntil: 'domcontentloaded' })
    await page.getByRole('link', { name: 'Merchant Sign In' }).first().click()
    // Wait for the cold merchant route and redirect before checking the login UI.
    await expect(page).toHaveURL(/\/en\/auth\/signin/, { timeout: 45_000 })
    await expect(page.getByRole('region', { name: 'Local QA' })).toBeVisible()
    await signIn('clean@local.test', 'clean')
    await expect(page.getByRole('heading', { name: 'Create your merchant workspace' })).toBeVisible()
    const localMerchantName = `M2.5 Local QA ${runId}`
    await page.getByLabel(/business, brand, or store name/i).fill(localMerchantName)
    await page.getByRole('button', { name: /create merchant workspace/i }).click()
    await expect(page.locator('[data-onboarding-state="created"]')).toContainText('Workspace created')
    await expect(page.locator('#merchant-switcher')).toBeVisible()
    const merchantOptions = await page.locator('#merchant-switcher option').evaluateAll((options) => options.map((option) => ({ id: (option as HTMLOptionElement).value, name: option.textContent?.trim() ?? '' })))
    const freeMerchant = merchantOptions.find((merchant) => merchant.name === localMerchantName)
    expect(freeMerchant, 'The newly created Local QA Merchant is selected').toBeTruthy()

    const freeFixture = await prepareMerchant(freeMerchant!.id, `m2-5-free-${runId}`)
    await completePrivateStorePreview(freeMerchant!.id)

    await signIn('test@example.com', 'existing')
    const existingMerchantOptions = await page.locator('#merchant-switcher option').evaluateAll((options) => options.map((option) => ({ id: (option as HTMLOptionElement).value, name: option.textContent?.trim() ?? '' })))
    const growthMerchant = existingMerchantOptions.find((merchant) => merchant.name === 'Local QA-USAGE')
    expect(growthMerchant, 'The seeded Local QA-USAGE TEST Merchant is present').toBeTruthy()
    const growthFixture = await prepareMerchant(growthMerchant!.id, 'local-qa-usage')
    if (growthFixture.storeStatus === 'DRAFT') {
      await completePrivateStorePreview(growthMerchant!.id)
      // The archived Campaign recovery link is only offered when a real,
      // same-merchant ACTIVE Store exists. Publish this disposable TEST
      // Merchant's prepared Store through the canonical approval UI.
      await page.goto(`/en/merchant/store?merchantId=${encodeURIComponent(growthMerchant!.id)}`, { waitUntil: 'networkidle' })
      await expect(page.getByRole('heading', { name: 'Store', level: 1 })).toBeVisible()
      await expect(page.getByText('DRAFT', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Preview Store' }).click()
      await expect(page.getByRole('region', { name: 'Private draft preview' })).toBeVisible()
      await page.getByRole('checkbox', { name: 'I approve publishing this Store publicly' }).check()
      await page.getByRole('button', { name: 'Publish Store' }).click()
      await expect(page.getByText('LIVE', { exact: true })).toBeVisible()
    } else {
      // Keep an existing ACTIVE Store unchanged; Campaign testing uses its
      // own independently created DRAFT state.
      expect(growthFixture.storeStatus).toBe('ACTIVE')
    }
    const growthRoute = `/en/merchant/campaigns?merchantId=${encodeURIComponent(growthMerchant!.id)}`

    // The new FREE workspace belongs to the clean identity, so restore that
    // supported mock login before exercising its campaign entitlement.
    await signIn('clean@local.test', 'clean')
    await page.goto(`/en/merchant?merchantId=${encodeURIComponent(freeMerchant!.id)}`, { waitUntil: 'networkidle' })
    await page.getByRole('link', { name: 'Campaigns', exact: true }).first().click()
    journeyClicks.homeToCampaignList += 1
    await expect(page).toHaveURL(/\/en\/merchant\/campaigns(?:\?|$)/)
    await expect(page.getByRole('heading', { name: 'Campaigns', level: 1 })).toBeVisible()
    await expect(page.getByText('No Campaigns yet')).toBeVisible()
    await capture('01-campaign-list-empty-desktop')
    await page.setViewportSize({ width: 390, height: 844 })
    await capture('09-campaign-list-mobile')
    await page.setViewportSize({ width: 1440, height: 900 })

    await page.getByRole('button', { name: 'Create Campaign' }).first().click()
    journeyClicks.createToPrivatePreview += 1
    const freeCampaignName = `M2.5 Local QA Draft ${runId}`
    await page.getByLabel('Campaign name *').fill(freeCampaignName)
    await page.getByLabel('Shopper-facing headline').fill('Discover frames for every day')
    await page.getByRole('button', { name: 'Create draft' }).click()
    journeyClicks.createToPrivatePreview += 1
    await expect(page.getByRole('heading', { name: freeCampaignName, level: 1 })).toBeVisible()
    await expect(page.getByText('Needs attention').first()).toBeVisible()
    await capture('02-campaign-draft-incomplete-desktop', true)

    await expect(page.getByRole('checkbox', { name: `Select ${freeFixture.productName}` })).toBeVisible()
    await page.getByRole('checkbox', { name: `Select ${freeFixture.productName}` }).check()
    await page.getByLabel('Shopper-facing headline').fill('A refreshed story while product selection is saved')
    journeyClicks.createToPrivatePreview += 1
    const productsPut = page.waitForRequest((request) => new URL(request.url()).pathname.endsWith('/products') && request.method() === 'PUT')
    await page.getByRole('button', { name: 'Save product selection' }).click()
    await productsPut
    journeyClicks.createToPrivatePreview += 1
    await expect(page.getByText('Product selection saved.')).toBeVisible()
    await expect(page.getByText('Unsaved detail changes')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save campaign details' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Private Preview' })).toBeDisabled()
    const detailsPatch = page.waitForRequest((request) => request.url().includes('/campaigns/') && request.method() === 'PATCH')
    await page.getByRole('button', { name: 'Save campaign details' }).click()
    await detailsPatch
    await expect(page.getByText('Campaign details saved.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Private Preview' })).toBeEnabled()
    await capture('03-campaign-draft-ready-desktop', true)

    const draftCampaignId = page.url().match(/\/campaigns\/([^?]+)/)?.[1]
    expect(draftCampaignId).toBeTruthy()
    const draftCampaignResponse = await page.request.get(`/api/merchant/${encodeURIComponent(freeMerchant!.id)}/campaigns/${encodeURIComponent(draftCampaignId!)}`)
    const draftCampaign = await readApi<{ status: string; publicPath: string }>(draftCampaignResponse, 200, 'Read saved Draft Campaign')
    expect(draftCampaign.status).toBe('DRAFT')
    const draftPublicResponse = await page.request.get(draftCampaign.publicPath)
    expect(draftPublicResponse.status(), 'Draft public URL stays unavailable until public admission allows it').toBe(404)
    const draftPublicRouteStatus = draftPublicResponse.status()

    await page.getByRole('button', { name: 'Private Preview' }).click()
    journeyClicks.createToPrivatePreview += 1
    await expect(page.getByRole('region', { name: 'Private Campaign preview' })).toBeVisible()
    await expect(page.getByText('DRAFT · not public')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Private Campaign preview' }).getByText(freeFixture.productName)).toBeVisible()
    await capture('04-campaign-private-preview-desktop', true)
    await page.setViewportSize({ width: 390, height: 844 })
    await capture('10-campaign-draft-preview-mobile', true)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByRole('button', { name: 'Close Preview' }).click()
    await page.getByRole('checkbox', { name: 'I approve publishing this Campaign publicly.' }).scrollIntoViewIfNeeded()
    await capture('05-campaign-publish-approval-desktop', true)
    await page.getByRole('checkbox', { name: 'I approve publishing this Campaign publicly.' }).check()
    const freePublishResponse = page.waitForResponse((response) => response.url().includes('/publish') && response.status() === 409)
    await page.getByRole('button', { name: 'Publish Campaign' }).click()
    const limitResponse = await freePublishResponse
    expect(await limitResponse.json()).toMatchObject({ success: false, error: 'CAMPAIGN_LIMIT_REACHED' })
    await expect(page.getByText(/Your current plan includes up to 0 active Campaigns/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Review Plan & Usage' })).toBeVisible()
    await capture('06-campaign-plan-limit-desktop', true)

    // Growth is a separate seeded TEST Merchant owned by the existing identity.
    await signIn('test@example.com', 'existing')
    await page.goto(growthRoute, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Create Campaign' }).first().click()
    const liveCampaignName = `M2.5 Local QA Live ${runId}`
    await page.getByLabel('Campaign name *').fill(liveCampaignName)
    await page.getByLabel('Shopper-facing headline').fill('A considered frame collection')
    await page.getByRole('button', { name: 'Create draft' }).click()
    await expect(page.getByRole('heading', { name: liveCampaignName, level: 1 })).toBeVisible()
    await page.getByRole('checkbox', { name: `Select ${growthFixture.productName}` }).check()
    await page.getByRole('button', { name: 'Save product selection' }).click()
    await expect(page.getByText('Product selection saved.')).toBeVisible()
    await page.getByRole('checkbox', { name: 'I approve publishing this Campaign publicly.' }).check()
    await capture('07-campaign-publish-approved-desktop', true)
    await page.getByRole('button', { name: 'Publish Campaign' }).click()
    await expect(page.getByText('Campaign is live. Its public link is ready to share.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'View live Campaign' }).first()).toBeVisible()
    const campaignIdMatch = page.url().match(/\/campaigns\/([^?]+)/)
    expect(campaignIdMatch).toBeTruthy()
    const campaignResponse = await page.request.get(`/api/merchant/${encodeURIComponent(growthMerchant!.id)}/campaigns/${encodeURIComponent(campaignIdMatch![1])}`)
    const liveCampaign = await readApi<{ status: string; publicPath: string }>(campaignResponse, 200, 'Read canonical Live Campaign')
    expect(liveCampaign.status).toBe('ACTIVE')
    const publicResponse = await page.request.get(liveCampaign.publicPath)
    expect(publicResponse.status()).toBe(200)
    await capture('08-campaign-live-desktop', true)

    await page.setViewportSize({ width: 390, height: 844 })
    await capture('11-campaign-live-detail-mobile', true)
    await page.getByLabel('Shopper-facing headline').fill('Updated for shoppers immediately')
    await expect(page.getByText('Saving changes updates the live Campaign visible to shoppers.')).toBeVisible()
    await capture('12-campaign-live-edit-mobile', true)
    await page.getByRole('button', { name: 'Save campaign details' }).click()
    await expect(page.getByRole('alertdialog')).toContainText('will be visible immediately to shoppers')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Apply to live Campaign' }).click()
    await expect(page.getByText('Campaign details saved. These changes are now visible in your live Campaign.')).toBeVisible()
    const configureCampaignHandoff = await page.request.patch(
      `/api/merchant/${encodeURIComponent(growthMerchant!.id)}/campaigns/${encodeURIComponent(campaignIdMatch![1])}`,
      { data: {
        primaryCtaType: 'CUSTOM_LINK',
        primaryCtaLabel: 'Local Campaign destination',
        primaryCtaUrl: `/local/campaign-destination/${runId}`,
      } },
    )
    await readApi<unknown>(configureCampaignHandoff, 200, 'Configure Local Campaign handoff for archived guard verification')
    const updatedPublic = await page.request.get(liveCampaign.publicPath)
    expect(updatedPublic.status()).toBe(200)
    const cachedActiveHtml = await updatedPublic.text()
    expect(cachedActiveHtml).toContain('Updated for shoppers immediately')
    expect(cachedActiveHtml).toContain('Explore the collection')
    expect(cachedActiveHtml).toContain('Local Campaign destination')
    const publicUrl = new URL(liveCampaign.publicPath, process.env.PLAYWRIGHT_BASE_URL)
    const [, , , publicMerchantSlug, publicCampaignSlug] = publicUrl.pathname.split('/')
    expect(publicMerchantSlug).toBe('local-qa-usage')
    const campaignCacheTag = storeCampaignPublicHtmlCacheTag(new Request(publicUrl.toString()))
    expect(campaignCacheTag).toBe(`visutry:public-html:campaign:en:${publicMerchantSlug}:${publicCampaignSlug}`)

    const activeSessionResponse = await page.request.post('/api/store/sessions', {
      data: { merchantSlug: publicMerchantSlug, experienceSlug: publicCampaignSlug, locale: 'en', deviceType: 'desktop' },
    })
    const activeShopperSession = await readApi<{ merchantSessionId: string }>(activeSessionResponse, 200, 'Create Campaign session before archive')

    await page.setViewportSize({ width: 1440, height: 900 })
    await capture('13-campaign-live-edit-desktop', true)
    await page.getByLabel('Shopper-facing headline').fill('Unsaved headline must not be lost')
    await expect(page.getByRole('button', { name: 'Archive Campaign' })).toBeDisabled()
    await expect(page.getByText('Save your changes before archiving.')).toBeVisible()
    await page.getByLabel('Shopper-facing headline').fill('Updated for shoppers immediately')
    await expect(page.getByRole('button', { name: 'Archive Campaign' })).toBeEnabled()
    await page.getByRole('button', { name: 'Archive Campaign' }).first().click()
    await expect(page.getByRole('alertdialog')).toContainText('Existing public links may remain accessible')
    await capture('14-campaign-archive-confirmation-desktop')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive Campaign' }).click()
    await expect(page.getByText('Campaign archived. Existing public links may remain accessible under the archive policy.')).toBeVisible()
    await expect(page.getByText('This Campaign is archived and is read-only here.')).toBeVisible()
    await capture('15-campaign-archived-detail-desktop', true)
    await page.setViewportSize({ width: 390, height: 844 })
    await capture('16-campaign-archived-detail-mobile', true)

    // Model a previously cached ACTIVE public document, then evict only the
    // canonical Campaign Cache-Tag. This is a Playwright-local cache model;
    // it does not claim a live Cloudflare purge.
    const cacheEntries = new Map<string, { body: string; status: number; contentType: string }>([[campaignCacheTag!, {
      body: cachedActiveHtml,
      status: 200,
      contentType: updatedPublic.headers()['content-type'] ?? 'text/html; charset=utf-8',
    }]])
    const campaignPath = publicUrl.pathname
    await page.route((url) => new URL(url.toString()).pathname === campaignPath, async (route) => {
      if (route.request().resourceType() !== 'document') {
        await route.continue()
        return
      }
      const cached = cacheEntries.get(campaignCacheTag!)
      if (cached) {
        await route.fulfill({ status: cached.status, contentType: cached.contentType, body: cached.body })
        return
      }
      const origin = await route.fetch()
      await route.fulfill({ response: origin })
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    const staleHit = await page.goto(liveCampaign.publicPath, { waitUntil: 'networkidle' })
    expect(staleHit?.status()).toBe(200)
    await expect(page.getByRole('link', { name: 'Explore the collection' })).toBeVisible()
    await capture('17-campaign-stale-active-cache-hit-desktop', true)

    await prisma.$connect()
    const archivedActivitySnapshot = async () => {
      const [session, sessions, events, intents, tryOnTasks, usage, sponsoredUsage, decisionResults, assets, generationRequests] = await Promise.all([
        prisma.merchantSession.findUnique({ where: { id: activeShopperSession.merchantSessionId }, select: { status: true, lastActiveAt: true, updatedAt: true } }),
        prisma.merchantSession.count({ where: { merchantId: growthMerchant!.id, experienceId: draftCampaignId! } }),
        prisma.merchantEvent.count({ where: { merchantId: growthMerchant!.id, experienceId: draftCampaignId!, merchantSessionId: activeShopperSession.merchantSessionId } }),
        prisma.merchantIntent.count({ where: { merchantId: growthMerchant!.id, experienceId: draftCampaignId!, merchantSessionId: activeShopperSession.merchantSessionId } }),
        prisma.tryOnTask.count({ where: { merchantId: growthMerchant!.id, merchantSessionId: activeShopperSession.merchantSessionId } }),
        prisma.merchantUsageLedger.count({ where: { merchantId: growthMerchant!.id, merchantSessionId: activeShopperSession.merchantSessionId } }),
        prisma.merchantSponsoredUsage.count({ where: { merchantId: growthMerchant!.id, merchantSessionId: activeShopperSession.merchantSessionId, experienceId: draftCampaignId! } }),
        prisma.decisionResult.count({ where: { merchantId: growthMerchant!.id, merchantSessionId: activeShopperSession.merchantSessionId } }),
        prisma.storeAsset.count({ where: { merchantId: growthMerchant!.id, merchantSessionId: activeShopperSession.merchantSessionId } }),
        prisma.generationRequest.count({ where: { merchantId: growthMerchant!.id, campaignId: draftCampaignId! } }),
      ])
      return { session, sessions, events, intents, tryOnTasks, usage, sponsoredUsage, decisionResults, assets, generationRequests }
    }
    const activityBeforeBlockedRequests = await archivedActivitySnapshot()
    expect(activityBeforeBlockedRequests.session?.status).toBe('ACTIVE')

    const blockedRequestResults: Array<{ action: string; status: number; code: string | null }> = []
    const recordBlockedRequest = async (action: string, response: APIResponse, allowedStatuses: number[]) => {
      const body = await response.json() as { code?: string }
      expect(allowedStatuses, `${action} returned an expected fail-closed status`).toContain(response.status())
      blockedRequestResults.push({ action, status: response.status(), code: body.code ?? null })
    }
    await recordBlockedRequest('create-new-campaign-session', await page.request.post('/api/store/sessions', {
      data: { merchantSlug: publicMerchantSlug, experienceSlug: publicCampaignSlug, locale: 'en' },
    }), [409])
    await recordBlockedRequest('recommend', await page.request.post('/api/store/sessions/recommend', {
      data: { merchantSlug: publicMerchantSlug, merchantSessionId: activeShopperSession.merchantSessionId, geometryAnalysis: { status: 'unavailable' } },
    }), [409])
    await recordBlockedRequest('select-frame', await page.request.post('/api/store/sessions/select-frames', {
      data: { merchantSlug: publicMerchantSlug, merchantSessionId: activeShopperSession.merchantSessionId, frameIds: [growthFixture.frameId] },
    }), [409])
    await recordBlockedRequest('inquiry-intent', await page.request.post('/api/store/sessions/intent', {
      data: { merchantSlug: publicMerchantSlug, merchantSessionId: activeShopperSession.merchantSessionId, type: 'INQUIRY', clientActionId: `archived-${runId}` },
    }), [409])
    await recordBlockedRequest('product-click-intent', await page.request.post('/api/store/sessions/intent', {
      data: {
        merchantSlug: publicMerchantSlug,
        merchantSessionId: activeShopperSession.merchantSessionId,
        type: 'PRODUCT_CLICK',
        merchantFrameId: growthFixture.frameId,
        clientActionId: randomUUID(),
      },
    }), [409])
    await recordBlockedRequest('compare', await page.request.post('/api/store/sessions/compare', {
      data: {
        merchantSlug: publicMerchantSlug,
        merchantSessionId: activeShopperSession.merchantSessionId,
        frameIds: [growthFixture.frameId],
        clientActionId: randomUUID(),
      },
    }), [409])
    await recordBlockedRequest('try-on-submit', await page.request.post('/api/store/sessions/try-on', {
      data: {
        merchantSlug: publicMerchantSlug,
        merchantSessionId: activeShopperSession.merchantSessionId,
        merchantFrameId: growthFixture.frameId,
        batchId: `archived-${runId}`,
        clientSubmissionId: randomUUID(),
      },
    }), [409])
    await recordBlockedRequest('campaign-handoff', await page.request.post('/api/store/handoffs/invoke', {
      data: {
        merchantSlug: publicMerchantSlug,
        experienceSlug: publicCampaignSlug,
        experienceType: 'CAMPAIGN',
        action: 'CUSTOM_LINK',
        surface: 'DISCOVERY',
        clientActionId: randomUUID(),
        locale: 'en',
        deviceType: 'desktop',
      },
    }), [409])
    await recordBlockedRequest('poll-try-on', await page.request.post('/api/store/sessions/try-on/poll', {
      data: { merchantSlug: publicMerchantSlug, merchantSessionId: activeShopperSession.merchantSessionId, taskId: `archived-no-task-${runId}` },
    }), [409])
    await recordBlockedRequest('kiosk-reset', await page.request.post('/api/store/sessions/kiosk-reset', {
      data: { merchantSlug: publicMerchantSlug, experienceSlug: publicCampaignSlug },
    }), [403])
    const activityAfterBlockedRequests = await archivedActivitySnapshot()
    expect(activityAfterBlockedRequests).toEqual(activityBeforeBlockedRequests)
    expect(blockedRequestResults).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'create-new-campaign-session', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'recommend', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'select-frame', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'inquiry-intent', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'product-click-intent', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'compare', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'try-on-submit', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'campaign-handoff', status: 409, code: 'CAPABILITY_DISABLED' }),
      expect.objectContaining({ action: 'poll-try-on', status: 409, code: 'CAPABILITY_DISABLED' }),
    ]))

    const exactTagMatches = [...cacheEntries.keys()].filter((tag) => tag === campaignCacheTag)
    expect(exactTagMatches).toHaveLength(1)
    cacheEntries.delete(campaignCacheTag!)
    expect(cacheEntries.size).toBe(0)
    const archivedOriginResponse = await page.goto(liveCampaign.publicPath, { waitUntil: 'networkidle' })
    expect(archivedOriginResponse?.status()).toBe(200)
    await expect(page.getByRole('status')).toContainText('Campaign ended')
    await expect(page.getByRole('heading', { name: 'Updated for shoppers immediately' })).toBeVisible()
    await expect(page.getByRole('heading', { name: growthFixture.productName })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Visit the current Store' })).toHaveAttribute('href', `/en/store/${publicMerchantSlug}`)
    await expect(page.getByRole('link', { name: 'Explore the collection' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'View product' })).toHaveCount(0)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/i)
    await expect(page.locator('[data-archived-campaign="true"]')).toBeVisible()
    const archivedHero = page.locator('main img').first()
    await expect(archivedHero).toBeVisible()
    await archivedHero.evaluate((image) => (image as HTMLImageElement).decode())
    await capture('18-campaign-archived-guest-desktop', true)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390)
    await capture('19-campaign-archived-guest-mobile', true)

    await page.getByRole('link', { name: 'Visit the current Store' }).click()
    await expect(page).toHaveURL(new RegExp(`/en/store/${publicMerchantSlug}$`))
    await expect(page.locator('[data-store-discovery="true"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: `Shop the ${growthMerchant!.name} eyewear collection` })).toBeVisible()
    await page.setViewportSize({ width: 1440, height: 900 })
    await capture('20-current-active-store-guest-desktop')
    const activeStoreResponse = await page.request.get(`/en/store/${publicMerchantSlug}`)
    expect(activeStoreResponse.status(), 'The independent ACTIVE Store remains publicly available').toBe(200)
    const activeStoreSession = await page.request.post('/api/store/sessions', { data: { merchantSlug: publicMerchantSlug, locale: 'en' } })
    expect(activeStoreSession.status(), 'The independent ACTIVE Store can still create shopper sessions').toBe(200)
    await prisma.$disconnect()

    const finalMetrics = screenshotMetrics[screenshotMetrics.length - 1]
    writeFileSync(`${evidenceDir}/README.md`, [
      '# P1-M2.5 Local Campaign workspace screenshots',
      '',
      `Local browser evidence captured ${new Date().toISOString()} against TEST Merchants only.`,
      `Database marker: ${process.env.VISUTRY_DATABASE_IDENTITY || '(missing)'}.`,
      'All writes were made through the authenticated local application APIs and browser UI; the Growth TEST Store was explicitly published through its canonical approval flow.',
      `Draft public URL before publish: HTTP ${draftPublicRouteStatus}.`,
      `Archived Campaign URL after exact local cache-tag eviction: HTTP ${archivedOriginResponse?.status()}, robots=${await page.locator('meta[name="robots"]').getAttribute('content')}, tag=${campaignCacheTag}.`,
      `Archived server guard responses: ${JSON.stringify(blockedRequestResults)}.`,
      `Campaign activity read-back before/after crafted requests (equal required): ${JSON.stringify({ before: activityBeforeBlockedRequests, after: activityAfterBlockedRequests })}.`,
      `Independent ACTIVE Store: public HTTP ${activeStoreResponse.status()}, new shopper session HTTP ${activeStoreSession.status()}.`,
      'Cache evidence is a Playwright in-memory route/cache-tag simulation only; live Cloudflare purge remains NOT VERIFIED.',
      '',
      'Desktop: 1440×900. Mobile: 390×844. Browser zoom: 100%.',
      '',
      ...screenshots.map((path) => `- ${path}`),
      '',
      `Per-screenshot viewport metrics: ${JSON.stringify(screenshotMetrics)}`,
      `Browser errors: ${JSON.stringify(browserErrors)}`,
      `Local dev-server HMR transport warnings (recorded, not suppressed): ${JSON.stringify(localDevTransportWarnings)}`,
      `HTTP 5xx: ${JSON.stringify(serverErrors)}`,
      `HTTP 4xx: ${JSON.stringify(clientErrorResponses)}`,
      `Generic resource console errors: ${JSON.stringify(networkConsoleErrors)}`,
      `Home → Campaign list click count: ${journeyClicks.homeToCampaignList}`,
      `Create form → private Preview click count: ${journeyClicks.createToPrivatePreview}`,
    ].join('\n'))
    console.log(JSON.stringify({ finalMetrics, screenshotMetrics, draftPublicRouteStatus, journeyClicks, screenshots, browserErrors, localDevTransportWarnings, serverErrors }))
    expect(screenshotMetrics.every((metrics) => !metrics.horizontalOverflow)).toBe(true)
    expect(browserErrors).toEqual([])
    expect(localDevTransportWarnings.every((message) => /^WebSocket connection to 'ws:\/\/(?:localhost|127\.0\.0\.1):\d+\/_next\/webpack-hmr' failed: Error in connection establishment: net::ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS$/.test(message))).toBe(true)
    expect(serverErrors).toEqual([])
    expect(clientErrorResponses).toEqual([{ status: 409, url: expect.stringContaining('/publish') }])
    expect(networkConsoleErrors).toHaveLength(1)
  })
})
