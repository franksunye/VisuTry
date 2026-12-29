import {
  StoreDomainError,
  buildStoreEventIdempotencyKey,
  mapGeometryToShopperSignals,
  merchantInactive,
  merchantNotFound,
  rankMerchantFrames,
  geometryQualityBand,
  shopperSignalCount,
  type GeometrySignalInput,
  type ShopperAnalysisSignals,
} from '../domain'
import type {
  MerchantEventRepository,
  MerchantFrameRecord,
  MerchantFrameRepository,
  MerchantRepository,
  MerchantSessionRepository,
  ExperienceRepository,
  DecisionResultRepository,
} from './ports/repositories'
import { requireOperableStoreSession } from './require-store-session'
import { productBrandForFrame } from './product-labels'
import { isMerchantFrameRecommendationReady } from '@/modules/merchant/domain/merchant-frame-readiness'
import { resolveMerchantCommercialCapability } from '../domain/merchant-commercial-capability'
import { resolvePublicDecisionJourney } from '../domain/experience-policy'
import type { StoreUsageRepository } from './ports/repositories'

import { isExplicitVisuTryDemoMerchant } from '../domain/merchant-commercial-state'
import type { StylistFilters } from '../contracts/requests'
import { stylistPreferenceScore, stylistReason } from '../domain/stylist-guidance'
import { rankStylistFrames } from '../domain/stylist-ranking'
import { VISUTRY_DEMO_MERCHANT_SLUG } from '../domain/visutry-demo-identity'

// Approved source SKUs only. The existing prepared-result service still authorizes and verifies assets.
const preparedSkus = new Set(['VT-DEMO-001', 'VT-DEMO-002'])

export type RecommendFramesInput = {
  stylist?: StylistFilters
  merchants: MerchantRepository
  frames: MerchantFrameRepository
  sessions: MerchantSessionRepository
  experiences?: ExperienceRepository
  events: MerchantEventRepository
  decisionResults?: DecisionResultRepository
  usage?: StoreUsageRepository
  slug: string
  merchantSessionId: string
  capabilityToken: string | null
  signals: GeometrySignalInput
  locale?: string | null
  deviceType?: string | null
  limit?: number
  clientActionId?: string | null
}

export type RecommendedFrameDto = {
  id: string
  sku: string | null
  name: string
  imageUrl: string | null
  productUrl: string | null
  price: number | null
  currency: string | null
  shape: string
  material: string | null
  color: string | null
  widthClass: string | null
  styleTags: string[]
  productBrand: string | null
  score: number
  reason: string
}

export type RecommendFramesResult = {
  stylistStatus?: ReturnType<typeof rankStylistFrames>['status']
  rankingVersion: string
  signalsUsed: ShopperAnalysisSignals
  frames: RecommendedFrameDto[]
  decisionResult?: { token: string; expiresAt: string }
}

export async function recommendMerchantFrames(
  input: RecommendFramesInput,
): Promise<RecommendFramesResult> {
  const merchant = await input.merchants.findBySlug(input.slug)
  if (!merchant) throw merchantNotFound()
  if (merchant.status !== 'ACTIVE') throw merchantInactive()
  if (input.stylist && (merchant.slug !== VISUTRY_DEMO_MERCHANT_SLUG || !isExplicitVisuTryDemoMerchant(merchant))) {
    throw new StoreDomainError('CAPABILITY_DISABLED', 'Stylist is only available in the demo store.', 409)
  }
  const commercialCapability = resolveMerchantCommercialCapability(merchant)

  const session = await requireOperableStoreSession({
    sessions: input.sessions,
    merchantId: merchant.id,
    merchantSessionId: input.merchantSessionId,
    capabilityToken: input.capabilityToken,
    requireShopperActions: true,
    experiences: input.experiences,
  })

  if (input.usage?.countAICommerceSessions && input.usage.consumeAICommerceSession) {
    const baselineCapability = commercialCapability
    const period = baselineCapability.state.period
    const used = await input.usage.countAICommerceSessions({
      merchantId: merchant.id,
      periodStart: period.start,
      periodEnd: period.end,
    })
    const capability = resolveMerchantCommercialCapability(merchant, { aiCommerceSessions: used })
    const decision = capability.decisions.RECOMMENDATION
    if (!decision.allowed) {
      throw new StoreDomainError(decision.code ?? 'FEATURE_NOT_INCLUDED', decision.message, 409)
    }
    if (baselineCapability.state.plan?.aiCommerceSessions != null) {
      await input.usage.consumeAICommerceSession({
        merchantId: merchant.id,
        merchantSessionId: session.id,
        periodStart: period.start,
        periodEnd: period.end,
        limit: baselineCapability.state.plan.aiCommerceSessions,
      })
    }
  }

  const experience = session.experienceId && input.experiences
    ? await input.experiences.findByMerchantAndId(merchant.id, session.experienceId)
    : null

  if (input.stylist && session.experienceId && (!experience || experience.merchantId !== merchant.id || experience.status !== 'ACTIVE')) {
    throw new StoreDomainError('CAPABILITY_DISABLED', 'This experience is unavailable.', 409)
  }

  const actionId = input.clientActionId ?? `recommend:${input.merchantSessionId}`

  await input.events.appendIdempotent({
    eventId: buildStoreEventIdempotencyKey({
      type: 'merchant_recommendation_started',
      merchantId: merchant.id,
      merchantSessionId: input.merchantSessionId,
      clientActionId: `${actionId}:start`,
    }),
    type: 'merchant_recommendation_started',
    merchantId: merchant.id,
    merchantSessionId: input.merchantSessionId,
    experienceId: session.experienceId,
    source: 'SERVER',
    locale: input.locale ?? null,
    deviceType: input.deviceType ?? null,
  })

  const signals = mapGeometryToShopperSignals(input.signals)
  const activeFrames = experience && input.frames.findActiveByMerchantAndExperience
    ? await input.frames.findActiveByMerchantAndExperience(merchant.id, experience)
    : await input.frames.findActiveByMerchant(merchant.id)

  const recommendationFrames = activeFrames.filter(isMerchantFrameRecommendationReady)

  if (!input.stylist && recommendationFrames.length === 0) {
    throw new StoreDomainError(
      'FRAME_INACTIVE',
      'No recommendation-ready frames are available in this store yet.',
      409,
    )
  }

  const brief = input.stylist
  const shortlist = brief && rankStylistFrames(
    brief.preparedOnly
      ? recommendationFrames.filter(frame => preparedSkus.has(frame.sku ?? ''))
      : recommendationFrames,
    {
      merchantId: merchant.id,
      allowedFrameIds: experience?.frameIds,
      signals,
      required: {
        maxPrice: brief.maxPrice,
        currency: brief.currency,
        widthClass: brief.widthClass,
        shape: brief.shape,
        color: brief.color,
        material: brief.material,
      },
      preferred: { style: brief.style },
      preferencePoints: frame => stylistPreferenceScore(frame, brief),
    },
  )
  const ranking = shortlist ?? rankMerchantFrames(
    recommendationFrames.map(toRankable),
    signals,
    { merchantId: merchant.id, limit: input.limit ?? 6 },
  )

  const byId = new Map(recommendationFrames.map((frame) => [frame.id, frame]))
  const frames: RecommendedFrameDto[] = ranking.frames.flatMap((ranked, index) => {
    const frame = byId.get(ranked.frameId)
    if (!frame) return []
    return [
      {
        id: frame.id,
        sku: frame.sku,
        name: frame.name,
        imageUrl: frame.imageUrl,
        productUrl: frame.productUrl,
        price: frame.price,
        currency: frame.currency,
        shape: frame.shape,
        material: frame.material,
        color: frame.color,
        widthClass: frame.widthClass,
        styleTags: frame.styleTags,
        productBrand: productBrandForFrame(frame),
        // Intent bonuses change order, not the underlying geometry score.
        score: shortlist ? ranked.score % 101 : ranked.score,
        reason: brief ? stylistReason(frame, brief, index, signals) : ranked.reason,
      },
    ]
  })

  await input.events.appendIdempotent({
    eventId: buildStoreEventIdempotencyKey({
      type: 'merchant_recommendation_completed',
      merchantId: merchant.id,
      merchantSessionId: input.merchantSessionId,
      clientActionId: `${actionId}:done`,
    }),
    type: 'merchant_recommendation_completed',
    merchantId: merchant.id,
    experienceId: session.experienceId,
    merchantSessionId: input.merchantSessionId,
    source: 'SERVER',
    locale: input.locale ?? null,
    deviceType: input.deviceType ?? null,
    metadata: {
      rankingVersion: ranking.rankingVersion,
      resultCount: frames.length,
      topMatchScore: frames.length > 0 ? Math.min(99, Math.round(frames[0].score)) : null,
      averageMatchScore:
        frames.length > 0
          ? Math.min(
              99,
              Math.round(frames.reduce((sum, frame) => sum + frame.score, 0) / frames.length),
            )
          : null,
      faceShape: signals.faceShape ?? null,
      primaryFaceShape: signals.faceShape ?? null,
      preferredWidthClass: signals.preferredWidthClass ?? null,
      geometryQualityBand: geometryQualityBand(signals),
      signalCount: shopperSignalCount(signals),
      ...(shortlist ? { stylistStatus: shortlist.status, previewOnly: Boolean(brief?.previewOnly) } : {
        usedAlternativeShape: (ranking.frames[0] as { usedAlternativeShape?: boolean } | undefined)?.usedAlternativeShape ?? false,
      }),
    },
  })

  await input.sessions.touch(merchant.id, input.merchantSessionId, new Date())

  // A draft, including a successful one, must not reset Compare or revoke a saved private link.
  const decisionResult = !brief?.previewOnly && frames.length > 0 && input.decisionResults && commercialCapability.decisions.DECISION_RESULT.allowed
    ? await input.decisionResults.upsertRecommendation({
        merchantId: merchant.id,
        experienceId: session.experienceId,
        merchantSessionId: session.id,
        expiresAt: session.expiresAt,
        journey: {
          experienceId: experience?.id ?? null,
          experienceType: experience?.type ?? 'STORE',
          experienceSlug: experience?.slug ?? null,
          enabledStages: resolvePublicDecisionJourney(merchant, experience).enabledStages,
        },
        faceFit: {
          faceShape: signals.faceShape ?? null,
          alternativeShapes: signals.alternativeFaceShapes ?? [],
          preferredWidthClass: signals.preferredWidthClass ?? null,
          geometryQualityBand: geometryQualityBand(signals),
          qualityScore: signals.geometryQualityScore ?? null,
          signalCount: shopperSignalCount(signals),
        },
        rankingVersion: ranking.rankingVersion,
        frames: frames.map((frame) => ({
          frameId: frame.id,
          sku: frame.sku ?? null,
          name: frame.name,
          imageUrl: frame.imageUrl,
          productUrl: frame.productUrl,
          score: frame.score,
          reason: frame.reason,
        })),
      })
    : null

  return {
    rankingVersion: ranking.rankingVersion,
    signalsUsed: signals,
    ...(shortlist ? { stylistStatus: shortlist.status } : {}),
    frames,
    ...(decisionResult ? { decisionResult: { token: decisionResult.shareToken, expiresAt: decisionResult.expiresAt.toISOString() } } : {}),
  }
}

function toRankable(frame: MerchantFrameRecord) {
  return {
    id: frame.id,
    merchantId: frame.merchantId,
    name: frame.name,
    shape: frame.shape,
    material: frame.material,
    color: frame.color,
    widthClass: frame.widthClass,
    styleTags: frame.styleTags,
  }
}
