const { generateKeyPairSync, createHash, randomUUID, sign } = require('crypto'),
  http = require('http')
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'qa', use: 'sig', alg: 'RS256' }
const encode = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
const issuer = 'http://127.0.0.1:3998',
  redirect = 'http://127.0.0.1:3003/api/auth/callback/auth0'
const codes = new Map()
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, issuer),
    q = url.searchParams
  const json = (x) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(x))
  }
  if (url.pathname === '/.well-known/openid-configuration')
    return json({
      issuer,
      authorization_endpoint: issuer + '/authorize',
      token_endpoint: issuer + '/token',
      jwks_uri: issuer + '/jwks',
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
      code_challenge_methods_supported: ['S256'],
    })
  if (url.pathname === '/jwks') return json({ keys: [jwk] })
  if (
    url.pathname === '/authorize' &&
    q.get('redirect_uri') === redirect &&
    q.get('client_id') === 'localqa' &&
    q.get('state') &&
    q.get('code_challenge_method') === 'S256'
  ) {
    const code = randomUUID()
    codes.set(code, {
      challenge: q.get('code_challenge'),
      user: req.headers.cookie?.includes('localactor=second') ? 'second' : 'first',
    })
    res.writeHead(302, { Location: redirect + '?' + new URLSearchParams({ code, state: q.get('state') }) })
    return res.end()
  }
  if (url.pathname === '/token') {
    let raw = ''
    for await (const c of req) raw += c
    const form = new URLSearchParams(raw),
      code = form.get('code'),
      record = codes.get(code)
    codes.delete(code)
    if (
      record &&
      form.get('redirect_uri') === redirect &&
      createHash('sha256')
        .update(form.get('code_verifier') || '')
        .digest('base64url') === record.challenge
    ) {
      const now = Math.floor(Date.now() / 1000),
        id = record.user
      const content =
        encode({ alg: 'RS256', kid: 'qa', typ: 'JWT' }) +
        '.' +
        encode({
          iss: issuer,
          sub: 'auth0|synthetic-' + id,
          aud: 'localqa',
          iat: now,
          exp: now + 300,
          nickname: 'Demo ' + id,
          email: id + '@qa.invalid',
          email_verified: true,
        })
      verified++
      return json({
        access_token: randomUUID(),
        token_type: 'Bearer',
        expires_in: 300,
        id_token:
          content + '.' + sign('RSA-SHA256', Buffer.from(content), privateKey).toString('base64url'),
      })
    }
  }
  res.statusCode = 400
  json({ error: 'invalid_request' })
})

const { chromium } = require('@playwright/test')
const { Client } = require('pg')
const assert = require('node:assert/strict')
const origin = 'http://127.0.0.1:3003'
const dbUrl = 'postgresql://ci@127.0.0.1:55467/postgres'
let verified = 0

async function journey(browser, db) {
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
  })
  await context.route('**/*', (route) =>
    [origin, issuer].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  )
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  async function login(actor, create) {
    await context.clearCookies()
    await context.addCookies([{ url: issuer, name: 'localactor', value: actor }])
    console.log('Local OIDC', actor, create ? 'signup' : 'return')
    if (page.viewportSize().width >= 1000) {
      await page.goto('/en/business')
      await page.getByRole('link', { name: 'Merchant Sign In' }).first().click()
    } else {
      await page.goto('/en/merchant?commercialIntent=FREE')
    }
    await page.waitForURL('**/en/auth/signin**')
    await page
      .getByRole('button', { name: create ? 'Create merchant account' : 'I already have an account' })
      .click()
    await page.waitForURL('**/en/merchant**')
    await page.waitForLoadState('networkidle')
  }
  await login('first', true)
  await page.getByLabel(/business, brand, or store name/i).fill('Local QA Eyewear')
  await page.getByRole('button', { name: /create merchant workspace/i }).click()
  await page.getByRole('tab', { name: 'Add manually' }).click()
  const merchantId = await page.getByLabel('Active merchant').inputValue()
  assert.ok(merchantId)
  await page.getByLabel('Product name for product 1').fill('QA Round Frame')
  await page
    .getByLabel('Product image URL for product 1')
    .fill(origin + '/assets/glasses-presets/large-round-classic.jpg')
  await page.getByLabel('Merchant SKU for product 1').fill('QA-FRAME-001')
  await page.getByRole('button', { name: 'Review product' }).click()
  await page.getByRole('button', { name: /Approve and import 1/ }).click()
  const store = page.locator('#store')
  await store.getByRole('button', { name: 'Create your Store' }).click()
  const recorded = page.waitForResponse(
    (r) =>
      r.url().endsWith('/activation-events') &&
      r.request().method() === 'POST' &&
      r.request().postData()?.includes('merchant_store_previewed'),
  )
  await store.getByRole('button', { name: 'Preview your Store' }).first().click()
  assert.ok((await recorded).ok())
  await page.getByText('Private draft preview', { exact: true }).waitFor()
  await page.getByText('DRAFT · not public', { exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await login('first', false)
  assert.equal(await page.getByLabel('Active merchant').inputValue(), merchantId)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  await login('second', true)
  await page.getByRole('heading', { name: /create your merchant workspace/i }).waitFor()
  const requests = await Promise.all(
    Array.from({ length: 5 }, () =>
      context.request.post('/api/merchant/workspaces', {
        data: { name: 'Second QA shop', commercialIntent: 'FREE' },
        headers: { Origin: origin },
      }),
    ),
  )
  assert.deepEqual(requests.map((r) => r.status()).sort(), [200, 200, 200, 200, 201])
  const ids = await Promise.all(requests.map(async (r) => (await r.json()).data.merchant.id))
  assert.ok(ids[0] && ids[0] !== merchantId && new Set(ids).size === 1)
  const base = '/api/merchant/' + merchantId
  assert.equal((await context.request.get(base + '/catalog')).status(), 404)
  assert.equal(
    (
      await context.request.post(base + '/store/preview', { data: {}, headers: { Origin: origin } })
    ).status(),
    404,
  )
  await context.clearCookies()
  for (const query of ['error=access_denied', 'code=invalid&state=stale']) {
    await page.goto('/api/auth/callback/auth0?' + query)
    const session = await context.request.get('/api/auth/session')
    assert.equal(session.status(), 200)
    assert.ok(!(await session.json()).user)
  }
  assert.equal(verified, 3)
  const rows = async (sql, args = []) => (await db.query(sql, args)).rows
  assert.equal((await rows('SELECT id FROM "User"')).length, 2)
  assert.equal((await rows('SELECT id FROM "Account" WHERE provider=$1', ['auth0'])).length, 2)
  const owners = await rows(
    'SELECT "userId" FROM "MerchantMembership" m JOIN "Merchant" s ON s.id=m."merchantId" WHERE role=$1 AND classification=$2',
    ['OWNER', 'TEST'],
  )
  assert.equal(owners.length, 2)
  assert.equal(new Set(owners.map((x) => x.userId)).size, 2)
  assert.deepEqual(await rows('SELECT status FROM "Experience"'), [{ status: 'DRAFT' }])
  const events = await rows('SELECT "eventType" FROM "MerchantActivationEvent" WHERE "merchantId"=$1', [
    merchantId,
  ])
  for (const key of [
    'merchant_workspace_created',
    'merchant_first_item_added',
    'merchant_store_previewed',
  ]) {
    assert.equal(events.filter((x) => x.eventType === key).length, 1, key)
  }
}

async function main() {
  assert.equal(process.env.APP_ENV, 'local')
  assert.equal(process.env.NEXTAUTH_URL, origin)
  assert.equal(process.env.DATABASE_URL, dbUrl)
  const db = new Client({ connectionString: dbUrl })
  let browser
  try {
    await db.connect()
    const marker = await db.query(
      'SELECT environment, "databaseIdentity" FROM "EnvironmentMetadata" WHERE id=$1',
      ['primary'],
    )
    assert.deepEqual(marker.rows, [
      { environment: 'LOCAL', databaseIdentity: 'local:127.0.0.1:55467/postgres' },
    ])
    await new Promise((resolve, reject) => server.once('error', reject).listen(3998, '127.0.0.1', resolve))
    browser = await chromium.launch()
    await journey(browser, db)
    console.log(
      'PASS: synthetic OIDC, owner, draft, re-login, concurrent creation, isolation, cancelled and stale callbacks',
    )
  } finally {
    server.close()
    server.closeAllConnections()
    await browser?.close()
    await db.end()
  }
}
main().catch((error) => {
  console.error(
    error.name,
    error.message.split('\n')[0],
    error.stack?.split('\n').find((l) => l.includes('merchant-oidc.cjs')),
  )
  process.exitCode = 1
})
