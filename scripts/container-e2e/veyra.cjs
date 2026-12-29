/* Synthetic TEST shoppers only. Run with run-veyra.sh, never a remote base URL. */
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFile } = require('node:fs/promises')
const { chromium } = require('@playwright/test')
const { Client } = require('pg')

const origin = 'http://127.0.0.1:3002'
const database = '127.0.0.1:55467/visutry_demo_e2e_veyra'
const slug = 'visutry-demo-optical'
const approved = {
  Rowan: '504fced34e90922ffe162c4abe746178777b4241afc5f262d28e93dba703b28c',
  Lane: '1c6f03785756d230fb1806572e03e9acf9eda32f150acb84ee783ee8bfac7b71',
}
let stage = 'isolation'

async function journey(browser, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.setDefaultTimeout(60000)
  let unexpected = 0
  let lostAcknowledgement = false
  const attempts = []
  const completed = new Set()
  page.on('pageerror', () => { unexpected++ })
  page.on('response', response => {
    const path = new URL(response.url()).pathname
    if (response.status() >= 500) unexpected++
    if (response.ok() && response.request().method() === 'POST') completed.add(path)
  })
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue()
    if (url.href.includes('briefcheck') || request.postDataBuffer()?.includes('briefcheck')) unexpected++
    if (url.origin !== origin) {
      unexpected++
      return route.abort('blockedbyclient')
    }
    if (url.pathname === '/api/store/sessions/try-on' && request.method() === 'POST') {
      attempts.push(request.postDataJSON().clientSubmissionId)
      if (!mobile && attempts.length === 1) {
        // Let the real handler commit, then drop its response and retry in the UI.
        const committed = await route.fetch({ maxRedirects: 0, timeout: 60000 })
        lostAcknowledgement = committed.ok() && (await committed.json()).data?.source === 'PREPARED_DEMO'
        return route.abort('connectionreset')
      }
    }
    return route.continue()
  })

  const label = mobile ? 'mobile' : 'desktop'
  const button = name => page.getByRole('button', { name, exact: true })
  async function screen(number) {
    stage = label + ' step ' + number
    const root = number === 1 ? page.getByTestId('demo-optical-hero') : page.locator('[data-veyra-step="' + number + '"]')
    await root.waitFor({ state: 'visible' })
    await page.evaluate(() => document.fonts.ready.then(() => true))
    assert.ok(await root.evaluate(element =>
      document.documentElement.scrollWidth <= innerWidth + 1 && element.scrollWidth <= element.clientWidth + 1,
    ))
    return root
  }
  async function preview(number, frame) {
    const root = await screen(number)
    const src = await root.evaluate(async el => {
      const images = Array.from(el.querySelectorAll('img'))
      for (const image of images) {
        if (!image.src.includes('/api/store/results/')) continue
        await image.decode()
        if (image.naturalWidth === 1122 && image.naturalHeight === 1402) return image.src
      }
    })
    assert.ok(src && new URL(src).origin === origin)
    const image = await context.request.get(src, { maxRedirects: 0 })
    assert.ok(image.ok())
    assert.equal(createHash('sha256').update(await image.body()).digest('hex'), approved[frame])
  }

  try {
    stage = label + ' entry'
    await page.goto(origin + '/en/store/' + slug, { waitUntil: 'domcontentloaded' })
    await screen(1)
    await page.getByRole('link', { name: 'Find my frames', exact: true }).click()
    await screen(2)
    await button('Let’s get started').click()
    await screen(3)
    await page.getByRole('radio', { name: /At work/ }).check()
    await button('Next question').click()
    await screen(4)
    await page.getByRole('radio', { name: /Approachable/ }).check()
    if (mobile) {
      await button('Describe your style').click()
      const dialog = page.getByRole('dialog', { name: 'Ask the stylist' })
      await dialog.getByRole('textbox').fill('What is the price? briefcheck')
      await button('Update my style').click()
      assert.match(await dialog.getByRole('alert').innerText(), /no prices/i)
      await dialog.getByRole('textbox').fill('A softer look for meetings please. briefcheck')
      await button('Update my style').click()
      await dialog.waitFor({ state: 'hidden' })
    }
    await button('See my picks').click()
    const picks = await screen(5)
    await picks.getByRole('heading', { name: /Rowan/ }).waitFor()
    await button('Preview both frames').click()
    if (!mobile) {
      stage = 'desktop retry'
      await picks.getByRole('alert').waitFor()
      assert.ok(lostAcknowledgement)
      await button('Preview both frames').click()
    }
    await preview(6, 'Rowan')
    await button('See Lane next').click()
    await preview(7, 'Lane')
    await button('Compare side by side').click()
    await screen(8)
    await button('Enlarge Rowan').click()
    await screen(6)
    await button('Back').click()
    await screen(8)
    if (mobile) {
      await button('I want a sharper look').click()
      await screen(11)
      await button('Ask the stylist').click()
      const dialog = page.getByRole('dialog', { name: 'Ask the stylist' })
      await dialog.getByRole('textbox').fill('Why not Rowan? briefcheck')
      await button('Update my style').click()
      assert.match(await dialog.getByRole('status').innerText(), /Lane.*work.*Rowan/)
      await button('Back to my picks').click()
      await screen(11)
    }
    const choice = mobile ? 'Lane' : 'Rowan'
    await button('Choose ' + choice).click()
    await screen(mobile ? 12 : 9)
    await button('View my style card').click()
    await screen(mobile ? 13 : 10)
    const download = page.waitForEvent('download')
    await button('Save style card').click()
    const card = await download
    assert.equal(card.suggestedFilename(), 'Veyra-' + choice + '.png')
    const png = await readFile(await card.path())
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 1400])
    await card.delete()
    stage = label + ' requests'
    assert.equal(attempts.length, mobile ? 2 : 3)
    assert.ok(attempts.every(Boolean) && new Set(attempts).size === 2)
    if (!mobile) assert.ok(attempts[0] === attempts[1])
    for (const suffix of ['', '/photo', '/recommend', '/select-frames', '/try-on', '/compare']) {
      assert.ok(completed.has('/api/store/sessions' + suffix), 'Missing successful Store action ' + suffix)
    }
    assert.equal(unexpected, 0)
    console.log('PASS', label, 'anonymous session, both verified previews, compare, choice and PNG', choice,
      mobile ? 'revised advice' : 'lost acknowledgement and recovery')
  } finally {
    await context.close()
  }
}

async function main() {
  assert.equal(process.env.APP_ENV, 'local')
  assert.equal(process.env.NEXTAUTH_URL, origin)
  assert.equal(process.env.VISUTRY_LOCAL_DEMO_EXECUTION_MODE, 'PREPARED_DEMO')
  assert.equal(process.env.VISUTRY_LOCAL_DEMO_PROVIDER_MODE, 'blocked')
  assert.equal(process.env.VISUTRY_LOCAL_DEMO_ISOLATED_DATABASE, '1')
  const connectionString = 'postgresql://ci@' + database
  assert.ok(process.env.DATABASE_URL === connectionString)
  const db = new Client({ connectionString })
  let browser
  try {
    await db.connect()
    const rows = async (sql, args) => (await db.query(sql, args)).rows
    assert.deepEqual(await rows('SELECT environment, "databaseIdentity" FROM "EnvironmentMetadata" WHERE id=$1', ['primary']),
      [{ environment: 'LOCAL', databaseIdentity: 'local:' + database }])
    const merchant = await rows('SELECT id, classification, "commercialExceptionCode" FROM "Merchant" WHERE slug=$1', [slug])
    assert.equal(merchant.length, 1)
    assert.equal(merchant[0].classification, 'TEST')
    assert.equal(merchant[0].commercialExceptionCode, 'VISUTRY_DEMO')
    const id = merchant[0].id
    const frames = await rows('SELECT id, sku FROM "MerchantFrame" WHERE "merchantId"=$1 AND status=$2', [id, 'ACTIVE'])
    assert.equal(frames.length, 10)
    const pair = frames.filter(f => ['VT-DEMO-001', 'VT-DEMO-002'].includes(f.sku)).map(f => f.id).sort()
    assert.equal(pair.length, 2)
    stage = 'launch'
    browser = await chromium.launch()
    await journey(browser, false)
    await journey(browser, true)
    stage = 'database'
    const results = await rows(`
      SELECT s."photoAssetId", d.payload
      FROM "MerchantSession" s LEFT JOIN "DecisionResult" d
        ON s.id = d."merchantSessionId" AND s."merchantId" = d."merchantId"
      WHERE s."merchantId" = $1`, [id])
    assert.equal(results.length, 2)
    for (const { photoAssetId, payload } of results) {
      assert.ok(photoAssetId && payload)
      assert.deepEqual(payload.selectedFrameIds.slice().sort(), pair)
      assert.deepEqual(payload.compare.frameIds.slice().sort(), pair)
      assert.deepEqual(payload.tryOnResults.map(r => r.frameId).sort(), pair)
      assert.ok(payload.tryOnResults.every(r => r.source === 'PREPARED_DEMO' && r.status === 'PREPARED'))
    }
    for (const table of ['TryOnTask', 'GenerationRequest', 'GenerationAttempt', 'MerchantAiRenderReservation', 'MerchantSponsoredUsage']) {
      assert.equal((await rows('SELECT 1 FROM "' + table + '" LIMIT 1')).length, 0, table)
    }
    const ledger = await rows('SELECT kind FROM "MerchantUsageLedger" WHERE "merchantId" = $1', [id])
    assert.ok(ledger.every(r => r.kind === 'SESSION'))
    console.log('PASS two isolated TEST sessions, unique prepared results, no generation, render holds or AI charges')
  } finally {
    await browser?.close()
    await db.end()
  }
}

// Suppress browser errors that may contain private media URLs or session IDs.
main().catch(error => {
  const line = error.stack?.split('\n').find(l => l.includes('veyra.cjs'))?.match(/veyra\.cjs:\d+/)?.[0]
  console.error('FAIL:', stage, error.name, line)
  process.exitCode = 1
})
