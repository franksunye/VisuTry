/** @jest-environment node */
import { getMerchantPreviewDesign, getPublishedDesign } from '@/modules/merchant/application/store-design'
import { baseDesign } from '@/modules/merchant/domain/store-design'
import { prisma } from '@/lib/prisma'

jest.mock('@/lib/prisma', () => ({ prisma: { storeDesign: { findFirst: jest.fn() } } }))
jest.mock('@/modules/store/application/public-discovery-invalidation', () => ({ invalidatePublicDiscovery: jest.fn() }))

describe('Published theme compatibility', () => {
  const lookup = prisma.storeDesign.findFirst as jest.Mock
  it.each([
    { code: 'P2021' },
    { code: 'P2022' },
    new Error('Prisma is not available in the Cloudflare runtime; use a direct Neon provider'),
  ])('returns legacy content when unavailable: %j', async error => {
    lookup.mockRejectedValueOnce(error)
    expect(await getPublishedDesign('A', 'S')).toBeNull()
  })
  it('never caches legacy content as a replacement for a transient database failure', async () => {
    lookup.mockRejectedValueOnce(new Error('temporarily unreachable'))
    await expect(getPublishedDesign('A', 'S')).rejects.toThrow('temporarily unreachable')
  })
  it('rejects unknown snapshots and never substitutes an unpublished draft', async () => {
    lookup.mockResolvedValueOnce({ draft: baseDesign('A'), published: null })
    expect(await getPublishedDesign('A', 'S')).toBeNull()
    lookup.mockResolvedValueOnce({ published: { schemaVersion: 2, themeVersion: 1, design: baseDesign() } })
    expect(await getPublishedDesign('A', 'S')).toBeNull()
  })
  it('only reads published designs from active Stores for anonymous shoppers', async () => {
    lookup.mockResolvedValueOnce(null)
    await getPublishedDesign('A', 'S')
    const query = lookup.mock.lastCall?.[0]
    expect(query.where).toMatchObject({ merchantId: 'A', experienceId: 'S', experience: { type: 'STORE', status: 'ACTIVE' } })
    expect(Object.keys(query.select)).toEqual(['published'])
  })
  it('lets the current merchant preview a published theme on a private Store without reading design drafts', async () => {
    const member = { userId: 'U', merchantId: 'A', membershipId: 'M', role: 'ADMIN' as const }
    lookup.mockResolvedValueOnce({
      draft: baseDesign('C'),
      published: { schemaVersion: 1, themeVersion: 1, design: baseDesign('A') },
    })
    expect(await getMerchantPreviewDesign(member, 'S')).toEqual(baseDesign('A'))
    const query = lookup.mock.lastCall?.[0]
    expect(query.where).toMatchObject({
      merchantId: 'A', experienceId: 'S', publishedVersion: { not: null },
      experience: {
        type: 'STORE', status: { in: ['DRAFT', 'ACTIVE'] },
        merchant: { memberships: { some: { id: 'M', userId: 'U', role: { in: ['OWNER', 'ADMIN'] } } } },
      },
    })
    expect(Object.keys(query.select)).toEqual(['published'])
    lookup.mockResolvedValueOnce({ draft: baseDesign('B'), published: null })
    expect(await getMerchantPreviewDesign(member, 'S')).toBeNull()
  })
})
