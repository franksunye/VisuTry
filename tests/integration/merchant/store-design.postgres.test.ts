/** @jest-environment node */
import { randomUUID } from 'node:crypto'
import { assertDatabaseEnvironment, assertLocalDatabaseUrl, requireExplicitAppEnvironment } from '@/lib/app-environment'
import { baseDesign, designAssetPath, type DesignAction } from '@/modules/merchant/domain/store-design'

jest.mock('@/modules/store/application/public-discovery-invalidation', () => ({
  invalidatePublicDiscovery: jest.fn(),
}))
jest.mock('@/lib/api-auth-runtime', () => ({ requireAuth: jest.fn() }))

// Run on an isolated, migrated PostgreSQL runner with a registered LOCAL marker:
// VISUTRY_DESIGN_POSTGRES=1 npx jest --runInBand tests/integration/merchant/store-design.postgres.test.ts
const run = process.env.VISUTRY_DESIGN_POSTGRES === '1' ? describe : describe.skip
run('Store design with PostgreSQL', () => {
  let db: typeof import('@/lib/prisma').prisma
  let service: typeof import('@/modules/merchant/application/store-design')
  const purge: jest.Mock = jest.requireMock('@/modules/store/application/public-discovery-invalidation').invalidatePublicDiscovery
  const id = randomUUID()
  const owner = 'OWNER-' + id
  const admin = 'ADMIN-' + id
  const merchant = 'TEST-A-' + id
  const other = 'TEST-B-' + id
  const command = (action: DesignAction['action'], draftVersion = 0, publishedVersion = 0) => ({
    action, draftVersion, publishedVersion, requestId: randomUUID(),
  })
  const store = async (merchantId = merchant, status: 'ACTIVE' | 'DRAFT' = 'ACTIVE', type: 'STORE' | 'CAMPAIGN' = 'STORE') => (
    await db.experience.create({
      data: { merchantId, slug: randomUUID(), name: 'TEST store', headline: 'Demo', description: 'One\nTwo', status, type },
    })
  ).id
  let seeded = false
  beforeAll(async () => {
    expect(requireExplicitAppEnvironment()).toBe('local')
    const url = new URL(assertLocalDatabaseUrl(process.env.DATABASE_URL))
    db = (await import('@/lib/prisma')).prisma
    await assertDatabaseEnvironment({
      client: db, expectedEnvironment: 'local', expectedDatabaseIdentity: 'local:' + url.host + url.pathname,
    })
    service = await import('@/modules/merchant/application/store-design')
    await db.user.createMany({ data: [{ id: owner }, { id: admin }] })
    seeded = true
    await db.merchant.createMany({
      data: [merchant, other].map(key => ({ id: key, name: key.slice(0, 6), slug: key.toLowerCase(), referenceData: true })),
    })
    await db.merchantMembership.createMany({ data: [
      { userId: owner, merchantId: merchant, role: 'OWNER' },
      { userId: admin, merchantId: merchant, role: 'ADMIN' },
    ] })
  })
  afterAll(async () => {
    if (seeded) {
      await db.experience.deleteMany({ where: { merchantId: { in: [merchant, other] } } })
      await db.merchant.deleteMany({ where: { id: { in: [merchant, other] } } })
      await db.user.deleteMany({ where: { id: { in: [owner, admin] } } })
    }
    await db?.$disconnect()
  })
  beforeEach(async () => {
    // The database permits only one active Store per merchant.
    await db.experience.deleteMany({ where: { merchantId: { in: [merchant, other] } } })
    purge.mockReset().mockResolvedValue({ publicHtmlPurge: { attempted: true, success: true } })
  })

  it('enforces owner-only mutation, tenant and store scope', async () => {
    const a = await store()
    const b = await store(other)
    const campaign = await store(merchant, 'ACTIVE', 'CAMPAIGN')
    const save = { ...command('save'), design: baseDesign() }
    const initial = await service.getDesignState(admin, merchant, a)
    expect(initial).toMatchObject({ draftVersion: 0, versions: [], draft: { body: 'One Two' } })
    await expect(service.mutateDesign(admin, merchant, a, save)).rejects.toMatchObject({ status: 404 })
    await expect(service.mutateDesign(owner, merchant, b, save)).rejects.toMatchObject({ status: 404 })
    await expect(service.getDesignState(owner, other, b)).rejects.toMatchObject({ httpStatus: 404 })
    await expect(service.mutateDesign(owner, merchant, campaign, save)).rejects.toMatchObject({ status: 404 })
    await expect(service.mutateDesign(owner, merchant, a, {
      ...save, design: { ...save.design, hero: designAssetPath + randomUUID() },
    })).rejects.toMatchObject({ code: 'INVALID_BRAND_MEDIA' })
    expect(await db.storeDesign.count({ where: { experienceId: a } })).toBe(0)
    expect(purge).not.toHaveBeenCalled()
  })

  it('serializes concurrent first writes, accepts one and rejects the stale writer', async () => {
    const a = await store()
    const result = await Promise.allSettled([baseDesign('A'), baseDesign('B')].map(design =>
      service.mutateDesign(owner, merchant, a, { ...command('save'), design })))
    expect(result.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect(result.find(r => r.status === 'rejected')).toMatchObject({ reason: { status: 409 } })
    expect(await service.getPublishedDesign(merchant, a)).toBeNull()
    expect(purge).not.toHaveBeenCalled()
  })

  it('keeps drafts private, commits once across retries, recovers failed purges and restores without republishing', async () => {
    const a = await store()
    const publish = { ...command('publish'), design: baseDesign('A') }
    purge.mockRejectedValueOnce(new Error('unreachable'))
    const first = await service.mutateDesign(owner, merchant, a, publish)
    expect(first).toMatchObject({ draftVersion: 1, syncPending: true, versions: [{ n: 1 }] })
    expect(await service.getPublishedDesign(other, a)).toBeNull()
    expect(await service.getPublishedDesign(merchant, a)).toEqual({ ...publish.design, name: merchant.slice(0, 6) })
    const replay = await service.mutateDesign(owner, merchant, a, publish)
    expect(replay).toMatchObject({ draftVersion: 1, syncPending: false, versions: [{ n: 1 }] })
    await expect(service.mutateDesign(owner, merchant, a, { ...publish, design: baseDesign('B') })).rejects.toMatchObject({ status: 409 })
    await service.mutateDesign(owner, merchant, a, { ...command('save', 1, 1), design: baseDesign('B') })
    expect(await service.getPublishedDesign(merchant, a)).toEqual({ ...publish.design, name: merchant.slice(0, 6) })
    purge.mockResolvedValueOnce({ publicHtmlPurge: { attempted: true, success: false } })
    expect((await service.mutateDesign(owner, merchant, a, command('publish', 2, 1))).syncPending).toBe(true)
    expect((await service.mutateDesign(owner, merchant, a, command('sync', 3, 2))).syncPending).toBe(false)
    const restored = await service.mutateDesign(owner, merchant, a, { ...command('restore', 3, 2), revision: 1 })
    expect(restored).toMatchObject({ draft: { ...publish.design, name: merchant.slice(0, 6) }, draftVersion: 4, versions: [{ n: 2 }, { n: 1 }] })
    expect(await service.getPublishedDesign(merchant, a)).toEqual({ ...baseDesign('B'), name: merchant.slice(0, 6) })
    expect(await db.merchantOperationAudit.count({ where: { merchantId: merchant, resourceId: a } })).toBe(4)
  })

  it('does not activate draft experiences', async () => {
    const a = await store(merchant, 'DRAFT')
    await service.mutateDesign(owner, merchant, a, { ...command('publish'), design: baseDesign() })
    expect(await service.getPublishedDesign(merchant, a)).toBeNull()
    expect((await db.experience.findUniqueOrThrow({ where: { id: a } })).status).toBe('DRAFT')
    expect(purge).not.toHaveBeenCalled()
  })

  it('links only matching assets, keeps drafts private and preserves published history', async () => {
    const { stageDesignAsset } = await import('@/modules/merchant/application/design-assets')
    const a = await store()
    const b = await store(other)
    const asset = randomUUID()
    const input = {
      id: asset, userId: owner, merchantId: merchant, experienceId: a, kind: 'hero' as const,
      mime: 'image/png', bytes: new Uint8Array([1, 2, 3]),
    }
    const url = await db.$transaction(tx => stageDesignAsset(tx, input))
    expect(url).toBe(designAssetPath + asset)
    const read = () => db.storeDesignAsset.findUniqueOrThrow({ where: { id: asset }, select: { publishedAt: true } })
    await expect(service.mutateDesign(owner, merchant, a, {
      ...command('publish'), design: { ...baseDesign(), logo: url },
    })).rejects.toMatchObject({ code: 'INVALID_BRAND_MEDIA' })
    const foreign = randomUUID()
    await db.storeDesignAsset.create({
      data: { id: foreign, kind: 'hero', merchantId: other, experienceId: b, mime: 'image/png', bytes: input.bytes, size: 3 },
    })
    await expect(service.mutateDesign(owner, merchant, a, {
      ...command('publish'), design: { ...baseDesign(), hero: designAssetPath + foreign },
    })).rejects.toMatchObject({ code: 'INVALID_BRAND_MEDIA' })
    const design = { ...baseDesign(), hero: url }
    await service.mutateDesign(owner, merchant, a, { ...command('save'), design })
    expect((await read()).publishedAt).toBeNull()
    await service.mutateDesign(owner, merchant, a, command('publish', 1))
    expect((await read()).publishedAt).not.toBeNull()
    await service.mutateDesign(owner, merchant, a, { ...command('publish', 2, 1), design: baseDesign() })
    const result = await service.mutateDesign(owner, merchant, a, { ...command('restore', 3, 2), revision: 1 })
    expect(result.draft).toEqual({ ...design, name: merchant.slice(0, 6) })
    expect(await service.getPublishedDesign(merchant, a)).toEqual({ ...baseDesign(), name: merchant.slice(0, 6) })
  })

  it('keeps sync pending if an old acknowledgement arrives after a newer purge fails', async () => {
    const a = await store()
    purge.mockImplementationOnce(async () => {
      purge.mockRejectedValueOnce(new Error('edge unavailable'))
      await service.mutateDesign(owner, merchant, a, { ...command('publish', 1, 1), design: baseDesign('C') })
      return { publicHtmlPurge: { attempted: true, success: true } }
    })
    const result = await service.mutateDesign(owner, merchant, a, { ...command('publish'), design: baseDesign('A') })
    expect(result).toMatchObject({ draftVersion: 2, syncPending: true })
    expect(await service.getPublishedDesign(merchant, a)).toEqual({ ...baseDesign('C'), name: merchant.slice(0, 6) })
  })

  it('rechecks revoked access and protects archived stores', async () => {
    const a = await store()
    const cmd = { ...command('publish'), design: baseDesign() }
    await service.getDesignState(owner, merchant, a)
    const where = { userId_merchantId: { userId: owner, merchantId: merchant } }
    try {
      await db.merchantMembership.update({ where, data: { role: 'ADMIN' } })
      await expect(service.mutateDesign(owner, merchant, a, cmd)).rejects.toMatchObject({ status: 404 })
    } finally {
      await db.merchantMembership.update({ where, data: { role: 'OWNER' } })
    }
    await db.experience.update({ where: { id: a }, data: { status: 'ARCHIVED' } })
    await expect(service.mutateDesign(owner, merchant, a, cmd)).rejects.toMatchObject({ status: 404 })
    expect(purge).not.toHaveBeenCalled()
  })

  it('serves approved hero bytes only to members until the Store and design are live', async () => {
    const a = await store(merchant, 'DRAFT')
    const { NextRequest } = await import('next/server')
    const upload = await import('@/app/api/merchant/[merchantId]/store/[experienceId]/design/assets/route')
    const media = await import('@/app/api/store/design-assets/[assetId]/route')
    const auth: jest.Mock = jest.requireMock('@/lib/api-auth-runtime').requireAuth
    const headers = { 'Content-Type': 'image/webp', 'X-Design-Upload': '1' }
    const body = new Uint8Array((await import('node:fs')).readFileSync('public/assets/demo/veyra-hero.webp'))
    auth.mockResolvedValue({ ok: true, userId: owner })
    const res = await upload.POST(new NextRequest('http://127.0.0.1/assets?kind=hero', { method: 'POST', headers, body }),
      { params: { merchantId: merchant, experienceId: a } })
    expect(res.status).toBe(200)
    const hero = (await res.json()).data as string
    const assetId = hero.slice(designAssetPath.length)
    const read = () => media.GET(new NextRequest('http://127.0.0.1' + hero), { params: { assetId } })
    const preview = await read()
    expect(preview.headers.get('cache-control')).toMatch(/private, no-store/)
    expect(Buffer.from(await preview.arrayBuffer()).equals(body)).toBe(true)
    auth.mockResolvedValue({ ok: false })
    expect((await read()).status).toBe(404)
    await service.mutateDesign(owner, merchant, a, { ...command('publish'), design: { ...baseDesign(), hero } })
    expect((await read()).status).toBe(404)
    await db.experience.update({ where: { id: a }, data: { status: 'ACTIVE' } })
    const published = await read()
    expect(published.headers.get('cache-control')).toMatch(/private, no-store/)
    expect(Buffer.from(await published.arrayBuffer()).equals(body)).toBe(true)
  })

  it('freezes an inherited display name across later brand changes', async () => {
    const a = await store()
    const original = merchant.slice(0, 6)
    try {
      await db.merchant.update({ where: { id: merchant }, data: { name: 'Legacy\nOptical' } })
      await service.mutateDesign(owner, merchant, a, { ...command('publish'), design: baseDesign() })
      await db.merchant.update({ where: { id: merchant }, data: { name: 'New brand' } })
      expect((await service.getPublishedDesign(merchant, a))?.name).toBe('Legacy Optical')
    } finally {
      await db.merchant.update({ where: { id: merchant }, data: { name: original } })
    }
  })

  it('checks session identity on each request and never serves cacheable draft data', async () => {
    const a = await store()
    const { NextRequest } = await import('next/server')
    const route = await import('@/app/api/merchant/[merchantId]/store/[experienceId]/design/route')
    const auth: jest.Mock = jest.requireMock('@/lib/api-auth-runtime').requireAuth
    auth.mockResolvedValue({ ok: true, userId: owner })
    const ctx = { params: { merchantId: merchant, experienceId: a } }
    const req = (data: unknown) => new NextRequest('http://127.0.0.1/design', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    })
    const save = { ...command('save'), design: baseDesign('C') }
    const success = await route.POST(req(save), ctx)
    expect(success.status).toBe(200)
    expect((await route.GET(req(null), ctx)).headers.get('cache-control')).toMatch(/no-store/)
    expect((await route.POST(req(save), ctx)).status).toBe(409)
    expect((await route.POST(req('x'.repeat(17000)), ctx)).status).toBe(413)
    auth.mockResolvedValueOnce({ ok: true, userId: admin })
    expect((await route.POST(req(save), ctx)).status).toBe(404)
  })
})
