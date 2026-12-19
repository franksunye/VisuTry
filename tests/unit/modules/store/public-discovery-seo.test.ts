import {
  resolveExperienceSearchVisibility,
  visibilityToRobots,
} from '@/modules/store/domain/experience-search-visibility'
import {
  buildExperienceDiscoveryJsonLd,
  buildExperienceDiscoveryMetadata,
} from '@/lib/store-discovery-seo'
import { SITE_CONFIG } from '@/lib/seo'
import { MERCHANT_DISCOVERY_EDITORIAL } from '@/config/merchant-discovery-editorial'
import {
  getPublicExperienceDiscovery,
  resolvePublicGenerativeTryOnAvailability,
  resolvePublicGenerativeTryOnStatus,
} from '@/modules/store/application/get-public-experience-discovery'
import type { PublicExperienceDiscovery } from '@/modules/store/application/get-public-experience-discovery'

const date = new Date('2026-08-12T00:00:00.000Z')

function frames(count = 4) {
  return Array.from({ length: count }, (_, index) => ({
    id: `frame-${index}`,
    name: `Frame ${index}`,
    brand: 'VisuTry Optical',
    imageUrl: `https://cdn.example.test/frame-${index}.jpg`,
    productUrl: `https://merchant.example.test/frame-${index}`,
    price: 12000,
    currency: 'usd',
    shape: 'round',
    material: 'acetate',
    color: 'black',
    widthClass: 'medium',
    updatedAt: date,
  }))
}

function visibilityInput(overrides: Record<string, unknown> = {}) {
  return {
    merchant: {
      name: 'VisuTry Optical',
      status: 'ACTIVE',
      websiteUrl: 'https://merchant.example.test',
      pilotType: 'LIVE',
      referenceData: false,
      sponsoredUsagePolicyKey: null,
    },
    experience: {
      type: 'CAMPAIGN' as const,
      name: 'Petite Fit',
      status: 'ACTIVE' as const,
      headline: 'Best glasses for petite faces',
      description: 'A factual frame edit.',
      referenceData: false,
    },
    frames: frames(),
    ...overrides,
  }
}

describe('ExperienceSearchVisibility', () => {
  it('indexes a live, approved merchant experience with a meaningful collection', () => {
    expect(resolveExperienceSearchVisibility(visibilityInput())).toBe('PUBLIC_INDEX')
  })

  it('indexes an explicitly VisuTry-owned experience', () => {
    expect(resolveExperienceSearchVisibility(visibilityInput({
      merchant: {
        ...visibilityInput().merchant,
        pilotType: null,
        sponsoredUsagePolicyKey: 'VISUTRY_OWNED',
      },
    }))).toBe('PUBLIC_INDEX')
  })

  it('keeps reference experiences readable but noindex', () => {
    expect(resolveExperienceSearchVisibility(visibilityInput({
      merchant: { ...visibilityInput().merchant, pilotType: 'REFERENCE', referenceData: true },
      experience: { ...visibilityInput().experience, referenceData: true },
    }))).toBe('PUBLIC_NOINDEX')
  })

  it('keeps draft content private and historical content readable without indexing', () => {
    expect(resolveExperienceSearchVisibility(visibilityInput({
      experience: { ...visibilityInput().experience, status: 'DRAFT' },
    }))).toBe('PRIVATE')
    expect(resolveExperienceSearchVisibility(visibilityInput({
      experience: { ...visibilityInput().experience, status: 'ARCHIVED' },
    }))).toBe('PUBLIC_NOINDEX')
  })

  it('noindexes thin content instead of inflating the index', () => {
    expect(resolveExperienceSearchVisibility({ ...visibilityInput(), frames: frames(3) })).toBe('PUBLIC_NOINDEX')
    expect(visibilityToRobots('PUBLIC_NOINDEX')).toEqual({ index: false, follow: true })
    expect(visibilityToRobots('PRIVATE')).toEqual({ index: false, follow: false })
  })

  it('keeps aggregate visibility consistent with full frame input', () => {
    const aggregateInput = {
      ...visibilityInput(),
      frames: [],
      frameCount: 4,
      hasProductDestination: true,
    }
    expect(resolveExperienceSearchVisibility(aggregateInput)).toBe('PUBLIC_INDEX')
    expect(resolveExperienceSearchVisibility({ ...aggregateInput, frameCount: 3 })).toBe('PUBLIC_NOINDEX')
  })
})

function discovery(): PublicExperienceDiscovery {
  return {
    merchant: {
      id: 'merchant-1',
      slug: 'visutry-optical',
      name: 'VisuTry Optical',
      logoUrl: null,
      websiteUrl: 'https://merchant.example.test',
      accentColor: '#1f4b5a',
      generativeTryOnAvailable: true,
      referenceData: false,
      pilotType: 'LIVE',
      updatedAt: date,
    },
    experience: {
      id: 'experience-1',
      merchantId: 'merchant-1',
      type: 'CAMPAIGN',
      slug: 'petite-fit',
      name: 'Petite Fit',
      status: 'ACTIVE',
      headline: 'Best glasses for petite faces',
      description: 'A factual frame edit.',
      heroAssetUrl: null,
      deliveryPolicy: { kioskEnabled: false, kioskIdleTimeoutSeconds: 120 },
      referenceData: false,
      updatedAt: date,
    },
    frames: frames(),
    experiencePolicy: {
      tryOnEnabled: true,
      compareEnabled: true,
      maxCompareFrames: 2,
      inquiryEnabled: false,
    },
    guestSponsoredTryOnLimit: null,
    visibility: 'PUBLIC_INDEX',
    lastModified: date,
  }
}

describe('Store/Campaign discovery SEO', () => {
  it.each(['STORE', 'CAMPAIGN'] as const)(
    'projects the same usage-aware Try-On capability for public %s discovery',
    async (type) => {
      const merchantRecord = {
        id: 'merchant-1',
        slug: 'visutry-optical',
        name: 'VisuTry Optical',
        logoUrl: null,
        websiteUrl: 'https://merchant.example.test',
        accentColor: '#1f4b5a',
        status: 'ACTIVE',
        planCode: 'LAUNCH',
        commercialStatus: 'PAID_ACTIVE',
        entitlementEffectiveFrom: new Date(Date.now() - 24 * 60 * 60 * 1000),
        billingPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdAt: date,
        updatedAt: date,
      }
      const repositories = {
        merchants: { findBySlug: jest.fn().mockResolvedValue(merchantRecord) },
        experiences: {
          findDefaultStore: jest.fn().mockResolvedValue({
            id: 'experience-1', merchantId: 'merchant-1', type: 'STORE', slug: 'store', name: 'Store', status: 'ACTIVE',
            headline: null, description: null, heroAssetUrl: null, referenceData: false, updatedAt: date,
          }),
          findPublicCampaignByMerchantAndSlug: jest.fn().mockResolvedValue({
            id: 'experience-1', merchantId: 'merchant-1', type: 'CAMPAIGN', slug: 'petite-fit', name: 'Petite Fit', status: 'ACTIVE',
            headline: null, description: null, heroAssetUrl: null, referenceData: false, updatedAt: date,
          }),
        },
        frames: { findActiveByMerchant: jest.fn().mockResolvedValue(frames()) },
      }
      const discoveryFor = (aiCommerceSessions: number) => getPublicExperienceDiscovery({
        ...repositories,
        slug: merchantRecord.slug,
        experienceSlug: type === 'CAMPAIGN' ? 'petite-fit' : null,
        commercialUsage: { aiCommerceSessions },
      } as never)

      const belowLimit = await discoveryFor(0)
      const atLimit = await discoveryFor(1000)
      expect(belowLimit?.merchant.generativeTryOnAvailable).toBe(true)
      expect(atLimit?.merchant.generativeTryOnAvailable).toBe(false)
    },
  )

  it.each(['STORE', 'CAMPAIGN'] as const)(
    'projects Founding Pilot render exhaustion consistently for public %s discovery',
    async (type) => {
      const merchantRecord = {
        id: 'merchant-pilot', slug: 'pilot-optical', name: 'Pilot Optical', status: 'ACTIVE',
        planCode: 'FOUNDING_PILOT', commercialStatus: 'PILOT_ACTIVE',
        createdAt: new Date('2026-08-01T00:00:00.000Z'), updatedAt: date,
      }
      const repositories = {
        merchants: { findBySlug: jest.fn().mockResolvedValue(merchantRecord) },
        experiences: {
          findDefaultStore: jest.fn().mockResolvedValue({
            id: 'experience-pilot', merchantId: merchantRecord.id, type: 'STORE', slug: 'store', name: 'Store', status: 'ACTIVE',
            headline: null, description: null, heroAssetUrl: null, referenceData: false, updatedAt: date,
          }),
          findPublicCampaignByMerchantAndSlug: jest.fn().mockResolvedValue({
            id: 'experience-pilot', merchantId: merchantRecord.id, type: 'CAMPAIGN', slug: 'summer', name: 'Summer', status: 'ACTIVE',
            headline: null, description: null, heroAssetUrl: null, referenceData: false, updatedAt: date,
          }),
        },
        frames: { findActiveByMerchant: jest.fn().mockResolvedValue(frames()) },
      }
      const discoveryFor = (standardTryOnGenerations: number, aiCommerceSessions = 0) => getPublicExperienceDiscovery({
        ...repositories,
        slug: merchantRecord.slug,
        experienceSlug: type === 'CAMPAIGN' ? 'summer' : null,
        commercialUsage: { aiCommerceSessions, standardTryOnGenerations },
      } as never)

      const underBothLimits = await discoveryFor(3499, 1499)
      const renderLimitReached = await discoveryFor(3500, 0)
      const sessionLimitReached = await discoveryFor(100, 1500)
      expect(underBothLimits?.merchant.generativeTryOnAvailable).toBe(true)
      expect(renderLimitReached?.merchant.generativeTryOnAvailable).toBe(false)
      expect(sessionLimitReached?.merchant.generativeTryOnAvailable).toBe(false)
    },
  )

  it('loads current-period usage for the live public capability overlay', async () => {
    const merchantRecord = {
      id: 'merchant-1', slug: 'visutry-optical', status: 'ACTIVE', planCode: 'LAUNCH',
      commercialStatus: 'PAID_ACTIVE', entitlementEffectiveFrom: new Date('2026-08-01T00:00:00.000Z'),
      billingPeriodEnd: new Date('2026-09-01T00:00:00.000Z'), createdAt: date,
    }
    const countAICommerceSessions = jest.fn().mockResolvedValue(1000)
    const available = await resolvePublicGenerativeTryOnAvailability({
      slug: merchantRecord.slug,
      merchants: { findPublicBySlug: jest.fn().mockResolvedValue(merchantRecord) } as never,
      usage: { countAICommerceSessions } as never,
      now: new Date('2026-08-15T00:00:00.000Z'),
    })

    expect(available).toBe(false)
    expect(countAICommerceSessions).toHaveBeenCalledWith({
      merchantId: 'merchant-1',
      periodStart: merchantRecord.entitlementEffectiveFrom,
      periodEnd: merchantRecord.billingPeriodEnd,
    })
  })

  it('identifies expired paid access separately from a plan feature exclusion', async () => {
    const merchantRecord = {
      id: 'merchant-expired', slug: 'expired-launch-store', status: 'ACTIVE', planCode: 'LAUNCH',
      commercialStatus: 'PAID_ACTIVE', entitlementEffectiveFrom: new Date('2026-07-01T00:00:00.000Z'),
      billingPeriodEnd: new Date('2026-08-01T00:00:00.000Z'), createdAt: date,
    }
    const countAICommerceSessions = jest.fn()
    const status = await resolvePublicGenerativeTryOnStatus({
      slug: merchantRecord.slug,
      merchants: { findPublicBySlug: jest.fn().mockResolvedValue(merchantRecord) } as never,
      usage: { countAICommerceSessions } as never,
      now: new Date('2026-08-15T00:00:00.000Z'),
    })

    expect(status).toEqual({ available: false, unavailableReason: 'COMMERCIAL_INACTIVE' })
    expect(countAICommerceSessions).not.toHaveBeenCalled()
  })

  it('uses the bounded Store Demo render allowance for explicit Demo Try-On availability', async () => {
    const merchantRecord = {
      id: 'merchant-demo', slug: 'visutry-demo-optical', status: 'ACTIVE', planCode: null,
      classification: 'TEST', pilotType: 'DEMO', commercialExceptionCode: 'VISUTRY_DEMO',
      commercialStatus: null, createdAt: date,
    }
    const countSuccessfulRenders = jest.fn().mockResolvedValue(499)
    const input = {
      slug: merchantRecord.slug,
      merchants: { findPublicBySlug: jest.fn().mockResolvedValue(merchantRecord) } as never,
      usage: { countSuccessfulRenders } as never,
      now: new Date('2026-08-15T00:00:00.000Z'),
    }

    await expect(resolvePublicGenerativeTryOnStatus(input)).resolves.toEqual({ available: true, unavailableReason: null })
    countSuccessfulRenders.mockResolvedValue(500)
    await expect(resolvePublicGenerativeTryOnStatus(input)).resolves.toEqual({ available: false, unavailableReason: 'USAGE_EXHAUSTED' })
    expect(countSuccessfulRenders).toHaveBeenCalledWith(merchantRecord.id)
  })

  it('counts both Founding Pilot quotas for the live public capability overlay', async () => {
    const merchantRecord = {
      id: 'merchant-pilot', slug: 'pilot-optical', status: 'ACTIVE', planCode: 'FOUNDING_PILOT',
      commercialStatus: 'PILOT_ACTIVE', createdAt: new Date('2026-08-01T00:00:00.000Z'),
    }
    const countAICommerceSessions = jest.fn().mockResolvedValue(0)
    const countSuccessfulRenders = jest.fn().mockResolvedValue(3500)
    const available = await resolvePublicGenerativeTryOnAvailability({
      slug: merchantRecord.slug,
      merchants: { findPublicBySlug: jest.fn().mockResolvedValue(merchantRecord) } as never,
      usage: { countAICommerceSessions, countSuccessfulRenders } as never,
      now: new Date('2026-08-15T00:00:00.000Z'),
    })

    expect(available).toBe(false)
    expect(countAICommerceSessions).toHaveBeenCalledTimes(1)
    expect(countSuccessfulRenders).toHaveBeenCalledWith(merchantRecord.id)
  })

  it.each([
    ['FOUNDING_LAUNCH_BONUS', undefined, 5000],
    [null, 4200, 4200],
  ] as const)('honors Founding Pilot render allowances in the public overlay (%s, %s)', async (commercialExceptionCode, standardRenderAllowance, limit) => {
    const merchantRecord = {
      id: 'merchant-pilot-special', slug: 'pilot-special', status: 'ACTIVE', planCode: 'FOUNDING_PILOT',
      commercialStatus: 'PILOT_ACTIVE', createdAt: new Date('2026-08-01T00:00:00.000Z'),
      commercialExceptionCode, standardRenderAllowance: standardRenderAllowance ?? null,
    }
    const countAICommerceSessions = jest.fn().mockResolvedValue(0)
    const countSuccessfulRenders = jest.fn().mockResolvedValue(limit - 1)
    const usage = { countAICommerceSessions, countSuccessfulRenders } as never
    const merchants = { findPublicBySlug: jest.fn().mockResolvedValue(merchantRecord) } as never
    const input = { slug: merchantRecord.slug, merchants, usage, now: new Date('2026-08-15T00:00:00.000Z') }

    await expect(resolvePublicGenerativeTryOnAvailability(input)).resolves.toBe(true)
    countSuccessfulRenders.mockResolvedValue(limit)
    await expect(resolvePublicGenerativeTryOnAvailability(input)).resolves.toBe(false)
    expect(countSuccessfulRenders).toHaveBeenCalledTimes(2)
  })

  it('uses factual merchant/campaign metadata and a clean canonical', () => {
    const metadata = buildExperienceDiscoveryMetadata({
      discovery: discovery(),
      locale: 'en',
      pathname: '/en/c/visutry-optical/petite-fit?utm_source=ignored',
    })

    expect(metadata.title).toBe('Best glasses for petite faces | VisuTry Optical')
    expect(metadata.description).toBe('A factual frame edit.')
    expect(metadata.alternates?.canonical).toBe(`${SITE_CONFIG.url}/en/c/visutry-optical/petite-fit`)
    expect(metadata.robots).toMatchObject({ index: true, follow: true })
    expect(metadata.openGraph).toMatchObject({ type: 'website', url: metadata.alternates?.canonical })
  })

  it('emits collection, organization, item list, and breadcrumbs without commerce claims', () => {
    const catalog = discovery()
    const jsonLd = buildExperienceDiscoveryJsonLd({
      discovery: catalog,
      locale: 'en',
      pathname: '/en/c/visutry-optical/petite-fit',
    })
    const graph = jsonLd['@graph'] as Array<Record<string, unknown>>
    const collection = graph.find((item) => item['@type'] === 'CollectionPage')!
    const organization = graph.find((item) => item['@type'] === 'Organization')!

    expect(collection).toBeDefined()
    expect(organization.name).toBe('VisuTry Optical')
    expect(collection.mainEntity).toEqual({
      '@type': 'ItemList',
      itemListElement: catalog.frames.map((frame, index) => ({
        '@type': 'ListItem', position: index + 1, name: frame.name, image: frame.imageUrl, url: frame.productUrl,
      })),
    })
    expect(graph.find((item) => item['@type'] === 'BreadcrumbList')).toBeDefined()
    expect(JSON.stringify(jsonLd)).not.toMatch(/Offer|Review|AggregateRating|availability/i)
  })

  it('uses the saved Store headline while preserving the fallback for existing stores', () => {
    const store = discovery()
    store.experience.type = 'STORE'
    store.experience.headline = 'Explore our everyday frames'
    const input = { discovery: store, locale: 'en' as const, pathname: '/en/store/visutry-optical' }
    expect(buildExperienceDiscoveryMetadata(input).title).toBe('Explore our everyday frames | VisuTry Optical')
    store.experience.headline = '  '
    expect(buildExperienceDiscoveryMetadata(input).title).toBe('VisuTry Optical Eyewear Collection | VisuTry')
  })

  it('keeps the English Canary copy consistent across metadata and visible collection data', () => {
    const canary = discovery()
    canary.merchant.slug = 'visutry-demo'
    canary.experience.slug = 'everyday-fit'
    canary.frames[1].shape = 'rectangle'
    const input = { discovery: canary, locale: 'en' as const, pathname: '/en/c/visutry-demo/everyday-fit' }
    const metadata = buildExperienceDiscoveryMetadata(input)
    expect(metadata.title).toBe(MERCHANT_DISCOVERY_EDITORIAL.title)
    expect(metadata.description).toBe(MERCHANT_DISCOVERY_EDITORIAL.description)
    expect(metadata.openGraph).toMatchObject({ title: metadata.title, description: metadata.description })
    expect((buildExperienceDiscoveryJsonLd(input)['@graph'] as Array<Record<string, unknown>>)[0])
      .toMatchObject({ name: metadata.title, description: metadata.description })

    const translated = { ...input, locale: 'ja' as const, pathname: '/ja/c/visutry-demo/everyday-fit' }
    expect(buildExperienceDiscoveryMetadata(translated)).toMatchObject({
      title: 'Best glasses for petite faces | VisuTry Optical',
      robots: { index: false, follow: true },
    })
    expect((buildExperienceDiscoveryJsonLd(translated)['@graph'] as Array<Record<string, unknown>>)[0].name)
      .not.toBe(MERCHANT_DISCOVERY_EDITORIAL.title)
  })

  it('does not identify legacy Canary products with the other Demo tenant’s detail URLs', () => {
    const canary = discovery()
    canary.merchant.slug = 'visutry-demo'
    canary.experience.slug = 'everyday-fit'
    canary.frames[0].productUrl = 'https://www.visutry.com/en/demo/frames/round'
    canary.frames[1].productUrl = 'https://merchant.example.test/actual-rectangle'
    const jsonLd = buildExperienceDiscoveryJsonLd({
      discovery: canary, locale: 'en', pathname: '/en/c/visutry-demo/everyday-fit',
    })
    expect(JSON.stringify(jsonLd)).not.toContain('/en/demo/frames/round')
    expect(JSON.stringify(jsonLd)).toContain('/en/discover/frames/frame-0')
    expect(JSON.stringify(jsonLd)).toContain('https://merchant.example.test/actual-rectangle')
    expect(canary.frames[0].productUrl).toBe('https://www.visutry.com/en/demo/frames/round')
  })

  it('resolves complete public discovery data without session/runtime services', async () => {
    const result = await getPublicExperienceDiscovery({
      slug: 'visutry-optical',
      experienceSlug: 'petite-fit',
      merchants: {
        findBySlug: jest.fn().mockResolvedValue({
          id: 'merchant-1',
          slug: 'visutry-optical',
          name: 'VisuTry Optical',
          logoUrl: null,
          websiteUrl: 'https://merchant.example.test',
          accentColor: null,
          status: 'ACTIVE',
          pilotType: 'LIVE',
          referenceData: false,
          sponsoredUsagePolicyKey: null,
          updatedAt: date,
        }),
      },
      experiences: {
        findPublicCampaignByMerchantAndSlug: jest.fn().mockResolvedValue({
          id: 'experience-1',
          merchantId: 'merchant-1',
          type: 'CAMPAIGN',
          slug: 'petite-fit',
          name: 'Petite Fit',
          status: 'ACTIVE',
          headline: 'Best glasses for petite faces',
          description: 'A factual frame edit.',
          heroAssetUrl: null,
          referenceData: false,
          frameIds: frames().map((frame) => frame.id),
          updatedAt: date,
        }),
        findActiveCampaignByMerchantAndSlug: jest.fn(),
        findDefaultStore: jest.fn(),
        hasAnyByMerchant: jest.fn(),
        findByMerchantAndId: jest.fn(),
      },
      frames: {
        findActiveByMerchantAndExperience: jest.fn().mockResolvedValue(frames()),
        findActiveByMerchant: jest.fn(),
      },
    } as never)

    expect(result?.visibility).toBe('PUBLIC_INDEX')
    expect(result?.merchant.name).toBe('VisuTry Optical')
    expect(result?.experience.headline).toBe('Best glasses for petite faces')
    expect(result?.frames[0]).toMatchObject({ name: 'Frame 0', productUrl: 'https://merchant.example.test/frame-0' })
  })
})
