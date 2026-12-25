/** @jest-environment node */
import { randomUUID } from 'node:crypto'
import { assertDatabaseEnvironment, assertLocalDatabaseUrl, databaseIdentityFromUrl } from '@/lib/app-environment'
import { readR2Media, deleteR2Media } from '@/lib/consumer-r2-media'
import { receiptField } from '@/lib/private-upload-policy'

jest.mock('@/lib/consumer-r2-media', () => ({ readR2Media: jest.fn(), deleteR2Media: jest.fn() }))
jest.mock('@/lib/logger', () => ({ logger: { warn: jest.fn() } }))

const run = process.env.PRIVATE_UPLOAD_DISPOSABLE_POSTGRES === '1' ? test : test.skip

run('private upload PostgreSQL commit, rollback, concurrent claim, orphan deletion and retry', async () => {
  expect(process.env.APP_ENV).toBe('local')
  expect(process.env.NODE_ENV).toBe('test')
  expect(process.env.GITHUB_ACTIONS).toBe('true')
  expect(process.env.VERCEL_ENV).toBeUndefined()
  const url = new URL(assertLocalDatabaseUrl(process.env.DATABASE_URL))
  expect([url.hostname, url.port, url.pathname, url.search]).toEqual(['127.0.0.1', '5432', '/visutry_sponsored_ci', ''])
  const { prisma } = await import('@/lib/prisma')
  const original = process.env
  let verified = false
  const refs: string[] = []
  const userId = 'qa-' + randomUUID()
  try {
    // Bootstrap the otherwise empty disposable CI service only. No update of existing markers.
    const identity = databaseIdentityFromUrl(url.href)!
    expect(await prisma.user.count()).toBe(0)
    expect(await prisma.consumerMediaStaging.count()).toBe(0)
    await prisma.environmentMetadata.createMany({ skipDuplicates: true,
      data: [{ id: 'primary', environment: 'LOCAL', databaseIdentity: identity }] })
    await assertDatabaseEnvironment({ client: prisma, expectedEnvironment: 'local', expectedDatabaseIdentity: identity })
    verified = true
    const { reserveUpload, redeemUpload } = await import('@/lib/private-upload-server')
    const { commitConsumerMedia, cleanupConsumerMediaStaging } = await import('@/lib/consumer-media-staging')
    const user = await prisma.user.create({ data: { id: userId, email: userId + '@example.test', creditsPurchased: 1 } })
    // Emulate the rollout contract only after binding Prisma to the local fixture.
    process.env = { ...original, APP_ENV: 'local', VERCEL_ENV: 'production', CONSUMER_MEDIA_WRITE_PROVIDER: 'r2',
      CONSUMER_MEDIA_R2_BUCKET: 'visutry-consumer-media-prod', NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE: 'enabled',
      PRIVATE_UPLOAD_SECRET: randomUUID() + randomUUID() }
    const submission = randomUUID()
    const slot = await reserveUpload(user.id, submission, 'try-on')
    expect(slot).not.toBeNull()
    const source = ['r2:tryon/user/' + slot!.ids[0], 'r2:tryon/item/' + slot!.ids[1]]
    refs.push(...source)
    const form = new FormData()
    form.set('clientSubmissionId', submission)
    form.set('expectedUserId', user.id)
    form.set(receiptField, slot!.receipt)
    ;(readR2Media as jest.Mock).mockImplementation(async (ref: string) => {
      expect(source).toContain(ref)
      return { bytes: new Uint8Array([255,216,255,source.indexOf(ref)]).buffer, contentType: 'image/jpeg' }
    })
    const redeem = () => redeemUpload(form, user.id, submission, 'try-on')
    expect((await redeem())?.refs).toEqual(source)
    const create = (fail: boolean) => commitConsumerMedia(source, async tx => {
      const task = await tx.tryOnTask.create({ data: { userId, userImageUrl: source[0], itemImageUrl: source[1],
        clientSubmissionId: submission } })
      if (fail) throw new Error('synthetic rollback')
      return task
    })
    await expect(create(true)).rejects.toThrow('synthetic rollback')
    expect(await prisma.consumerMediaStaging.count()).toBe(2)
    expect(await prisma.tryOnTask.count({ where: { userId } })).toBe(0)
    const outcomes = await Promise.allSettled([create(false), create(false)])
    expect(outcomes.filter(o => o.status === 'fulfilled')).toHaveLength(1)
    expect(await prisma.tryOnTask.count({ where: { userId } })).toBe(1)
    expect(await redeem()).toBeNull()
    expect(await prisma.consumerMediaStaging.count()).toBe(0)
    const orphan = await reserveUpload(user.id, randomUUID(), 'face')
    const ref = 'r2:face-analysis/' + orphan!.ids[0]
    refs.push(ref)
    const due = new Date(Date.now() + 3700000)
    ;(deleteR2Media as jest.Mock).mockRejectedValueOnce(new Error('synthetic outage')).mockResolvedValueOnce(undefined)
    expect(await cleanupConsumerMediaStaging(due)).toEqual({ scanned: 1, failed: 1 })
    expect(await cleanupConsumerMediaStaging(due)).toEqual({ scanned: 0, failed: 0 })
    expect(await cleanupConsumerMediaStaging(new Date(due.getTime() + 3700000))).toEqual({ scanned: 1, failed: 0 })
    expect((deleteR2Media as jest.Mock).mock.calls).toEqual([[ref], [ref]])
    expect(await prisma.consumerMediaStaging.count()).toBe(0)
    expect(await prisma.user.findUnique({ where: { id: userId } })).toEqual(user)
  } finally {
    process.env = original
    if (verified) {
      await prisma.tryOnTask.deleteMany({ where: { userId } })
      await prisma.consumerMediaStaging.deleteMany({ where: { reference: { in: refs } } })
      await prisma.user.deleteMany({ where: { id: userId } })
    }
    await prisma.$disconnect()
  }
})
