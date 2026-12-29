import { Prisma, type MerchantFrame } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { getMerchantProfile } from './get-merchant-profile'
import { MerchantAccessError, type MerchantAuthorization } from './merchant-access'
import { recordMerchantAgentOperation } from './merchant-agent-credentials'
import { isAgentMerchantActor, requireAgentScope, type MerchantActorContext } from '../domain/actor'
import {
  withPublicDiscoveryInvalidation,
} from '@/modules/store/application/public-discovery-invalidation'
import { getPublicEdgeTagsForMerchant } from '@/modules/store/application/public-edge-paths-server'
import {
  resolveMerchantFrameCorrectionEnrichmentStatus,
  resolveMerchantFrameEnrichmentStatus,
  validateMerchantFrameReadiness,
  type MerchantFrameEnrichmentStatus,
} from '../domain/merchant-frame-readiness'
import { validateMerchantFrameStoreReadiness } from '../domain/merchant-frame-store-readiness'
import { getMerchantPlanDefinition, resolveMerchantPlanCode } from '@/modules/merchant/domain/merchant-commercial-plans'
import { isCanonicalMerchantCommercialFields } from '@/modules/store/domain/merchant-commercial-state'
import { merchantCatalogItemIsReady, MERCHANT_ACTIVATION_EVENT } from '../domain/merchant-activation'
import { recordMerchantActivationEventWithClient } from './merchant-activation'
import { experienceCommands } from '@/modules/store/application/experience-command-service-prisma'
import { resolveDecisionJourneyPolicy } from '@/modules/store/domain/decision-journey'
import { resolvePublicDecisionJourney } from '@/modules/store/domain/experience-policy'
import { resolveSessionTryOnLimit } from '@/modules/store/domain/session-tryon-limit'
import { resolveExperienceDeliveryPolicy } from '@/modules/store/domain/delivery-profile'
import { getMerchantCommercialCapability } from './merchant-commercial-entitlements'
import { resolvePresentationMode, type PresentationMode } from '@/modules/store/domain/presentation-mode'
import type { DecisionJourneyPolicy } from '@/modules/store/domain/decision-journey'
import type { ExperienceDeliveryPolicy } from '@/modules/store/domain/delivery-profile'
import { resolveMerchantCatalogPresentation, type MerchantCatalogPresentationState } from '../domain/merchant-catalog-presentation'
import type { MerchantStorePreviewFrame, MerchantStoreWorkspace, MerchantStoreWorkspaceFrame } from './merchant-store-workspace'
import { resolveExperienceSearchReadiness } from '@/modules/store/domain/experience-search-visibility'
import { parseCatalogProductMediaUrl } from '../domain/merchant-catalog-media'

// Request-size safety guard, not a product-count/UI ceiling. Human Web can
// select the full catalog; the bounded API payload is aligned with catalog
// import capacity.
export const MAX_CATALOG_IMPORT = 1000
export const MAX_STORE_FRAMES = MAX_CATALOG_IMPORT

export type CatalogFrameInput = {
  sku?: string | null
  name: string
  brand?: string | null
  variant?: string | null
  imageUrl?: string | null
  productUrl?: string | null
  price?: number | null
  currency?: string | null
  shape?: string | null
  material?: string | null
  color?: string | null
  widthClass?: string | null
  styleTags?: string[]
  collectionTags?: string[]
  source?: 'MANUAL' | 'CSV' | 'EXTERNAL'
  externalId?: string | null
  sourceNotes?: string | null
  enrichmentStatus?: MerchantFrameEnrichmentStatus
}

export class MerchantOnboardingError extends Error {
  readonly code: string
  readonly httpStatus: number
  constructor(code: string, message: string, httpStatus = 400) {
    super(message)
    this.name = 'MerchantOnboardingError'
    this.code = code
    this.httpStatus = httpStatus
  }
}

type FrameForValidation = Pick<MerchantFrame, 'id' | 'sku' | 'name' | 'imageUrl' | 'shape' | 'widthClass' | 'status'> & Partial<Pick<MerchantFrame, 'productUrl' | 'externalId' | 'source' | 'enrichmentStatus'>>

function cleanText(value: string | null | undefined): string | null {
  const normalized = value?.trim()
  return normalized || null
}

function defaultStoreName(merchantName: string): string {
  const suffix = ' Store'
  const prefix = merchantName.trim()
  return prefix.length + suffix.length <= 120
    ? `${prefix}${suffix}`
    : `${prefix.slice(0, 120 - suffix.length).trimEnd()}${suffix}`
}

export function validateCatalogFrame(frame: FrameForValidation) {
  return validateMerchantFrameReadiness(frame)
}

export function validateMerchantCatalogImportFrame(frame: Pick<FrameForValidation, 'sku' | 'name' | 'imageUrl' | 'productUrl' | 'externalId' | 'source'>) {
  const readiness = validateMerchantFrameReadiness(frame)
  return { valid: readiness.importReady, issues: readiness.importIssues }
}

/**
 * A tenant-owned staged product photo can only be attached to its owner.
 * Ordinary independent merchant image URLs remain accepted as before.
 */
function assertCatalogProductImageOwner(imageUrl: string | null | undefined, merchantId: string) {
  if (!imageUrl) return
  let parsed: URL
  try { parsed = new URL(imageUrl) } catch { return }
  if (!parsed.pathname.startsWith('/merchant-catalog/')) return
  const owned = parseCatalogProductMediaUrl(imageUrl)
  if (!owned || owned.merchantId !== merchantId) {
    throw new MerchantOnboardingError('INVALID_CATALOG', 'This uploaded product image belongs to a different merchant.')
  }
}

function normalizeFrameInput(frame: CatalogFrameInput): Required<Pick<CatalogFrameInput, 'sku' | 'name' | 'shape'>> & CatalogFrameInput {
  const sku = frame.sku?.trim() || null
  const name = frame.name.trim()
  const shape = frame.shape?.trim() || null
  const source = frame.source ?? 'MANUAL'
  const productUrl = cleanText(frame.productUrl)
  const externalId = cleanText(frame.externalId) ?? (source === 'EXTERNAL' ? productUrl : null)
  const enrichmentStatus = resolveMerchantFrameEnrichmentStatus({ shape, enrichmentStatus: frame.enrichmentStatus })
  const validation = validateMerchantCatalogImportFrame({ sku, name, imageUrl: cleanText(frame.imageUrl), productUrl, externalId, source })
  if (!validation.valid) throw new MerchantOnboardingError('INVALID_CATALOG', `Catalog item is not importable: ${validation.issues.join(', ')}.`)
  if (frame.price != null && (!Number.isInteger(frame.price) || frame.price < 0)) {
    throw new MerchantOnboardingError('INVALID_CATALOG', 'price must be a non-negative integer in minor currency units.')
  }
  return {
    ...frame,
    sku,
    name,
    shape,
    brand: cleanText(frame.brand),
    variant: cleanText(frame.variant),
    imageUrl: cleanText(frame.imageUrl),
    productUrl,
    currency: cleanText(frame.currency)?.toLowerCase() ?? null,
    material: cleanText(frame.material),
    color: cleanText(frame.color),
    widthClass: cleanText(frame.widthClass),
    styleTags: frame.styleTags ?? [],
    collectionTags: frame.collectionTags ?? [],
    source,
    externalId,
    sourceNotes: cleanText(frame.sourceNotes),
    enrichmentStatus,
  }
}

function publicFrame(frame: MerchantFrame) {
  const validation = validateCatalogFrame(frame)
  const presentation = resolveMerchantCatalogPresentation(frame)
  return {
    id: frame.id,
    sku: frame.sku,
    name: frame.name,
    brand: frame.brand,
    variant: frame.variant,
    imageUrl: frame.imageUrl,
    productUrl: frame.productUrl,
    externalId: frame.externalId,
    price: frame.price,
    currency: frame.currency,
    shape: frame.shape,
    material: frame.material,
    color: frame.color,
    widthClass: frame.widthClass,
    styleTags: frame.styleTags,
    collectionTags: frame.collectionTags,
    source: frame.source,
    status: frame.status,
    enrichmentStatus: frame.enrichmentStatus,
    validation,
    presentation: {
      state: presentation.state,
      label: presentation.label,
      issueCodes: presentation.issueCodes,
      issueSummary: presentation.issueSummary,
    },
  }
}

type CatalogWorkspaceQuery = {
  actor: MerchantActorContext
  cursor?: string
  limit?: number
  search?: string
  readiness?: 'all' | 'ARCHIVED' | MerchantCatalogPresentationState
  frameId?: string
}

function matchesCatalogSearch(frame: ReturnType<typeof publicFrame>, search?: string) {
  const needle = search?.trim().toLocaleLowerCase()
  if (!needle) return true
  return [frame.sku, frame.name, frame.brand, frame.shape, frame.productUrl, frame.externalId]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase()
    .includes(needle)
}

export async function getMerchantCatalogWorkspace(input: CatalogWorkspaceQuery) {
  requireAgentScope(input.actor, 'catalog:read')
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100)
  const rows = await prisma.merchantFrame.findMany({
    where: { merchantId: input.actor.merchantId },
    orderBy: { id: 'asc' },
  })
  const allItems = rows.map(publicFrame)
  const focusedRow = input.frameId
    ? await prisma.merchantFrame.findFirst({ where: { id: input.frameId, merchantId: input.actor.merchantId } })
    : null
  const focusedFrame = focusedRow && (input.readiness === 'ARCHIVED' ? focusedRow.status === 'INACTIVE' : focusedRow.status !== 'INACTIVE') ? publicFrame(focusedRow) : null
  const activeItems = allItems.filter((item) => item.status !== 'INACTIVE')
  // Keep total (including archived) for the existing plan/catalog capacity contract.
  // Archived items do not consume active readiness metrics or appear by default.
  const summary = {
    total: allItems.length,
    archived: allItems.length - activeItems.length,
    ready: activeItems.filter((item) => item.presentation.state === 'READY').length,
    needsReview: activeItems.filter((item) => item.presentation.state === 'NEEDS_REVIEW').length,
    needsAttention: activeItems.filter((item) => item.presentation.state === 'NEEDS_ATTENTION').length,
  }
  const visibleItems = input.readiness === 'ARCHIVED'
    ? allItems.filter((item) => item.status === 'INACTIVE')
    : activeItems
  const filtered = visibleItems.filter((item) => matchesCatalogSearch(item, input.search))
    .filter((item) => !input.readiness || input.readiness === 'all' || input.readiness === 'ARCHIVED' || item.presentation.state === input.readiness)
  const start = input.cursor ? Math.max(filtered.findIndex((item) => item.id === input.cursor) + 1, 0) : 0
  const items = filtered.slice(start, start + limit)
  return { items, nextCursor: start + limit < filtered.length ? items.at(-1)?.id ?? null : null, summary, focusedFrame }
}

export async function listMerchantFrames(input: CatalogWorkspaceQuery) {
  return getMerchantCatalogWorkspace(input)
}

function identityFilters(frame: CatalogFrameInput) {
  return [
    ...(frame.sku ? [{ sku: frame.sku }] : []),
    ...(frame.externalId ? [{ source: frame.source, externalId: frame.externalId }] : []),
    ...(frame.productUrl ? [{ productUrl: frame.productUrl }] : []),
  ]
}

export async function updateMerchantFrame(input: { actor: MerchantActorContext; frameId: string; frame: CatalogFrameInput }) {
  requireAgentScope(input.actor, 'catalog:write')
  const existing = await prisma.merchantFrame.findFirst({ where: { id: input.frameId, merchantId: input.actor.merchantId } })
  if (!existing) throw new MerchantAccessError()
  const normalized = normalizeFrameInput({
    ...existing,
    ...input.frame,
    sku: input.frame.sku === undefined ? existing.sku : input.frame.sku,
    productUrl: input.frame.productUrl === undefined ? existing.productUrl : input.frame.productUrl,
    externalId: input.frame.externalId === undefined ? existing.externalId : input.frame.externalId,
    source: input.frame.source === undefined
      ? (existing.source === 'CSV' || existing.source === 'EXTERNAL' || existing.source === 'MANUAL' ? existing.source : 'MANUAL')
      : input.frame.source,
    sourceNotes: input.frame.sourceNotes === undefined ? existing.sourceNotes : input.frame.sourceNotes,
    enrichmentStatus: input.frame.enrichmentStatus ?? resolveMerchantFrameCorrectionEnrichmentStatus({
      shape: input.frame.shape === undefined ? existing.shape : input.frame.shape,
      previousShape: existing.shape,
      currentStatus: existing.enrichmentStatus,
    }),
  })
  assertCatalogProductImageOwner(normalized.imageUrl, input.actor.merchantId)
  const duplicate = await prisma.merchantFrame.findFirst({
    where: { merchantId: input.actor.merchantId, id: { not: input.frameId }, OR: identityFilters(normalized) },
    select: { id: true },
  })
  if (duplicate) throw new MerchantOnboardingError('DUPLICATE_CATALOG_IDENTITY', 'That product identity already belongs to another Catalog item.', 409)
  const persistedSource = input.frame.source ?? existing.source
  const merchant = await prisma.merchant.findUnique({ where: { id: input.actor.merchantId }, select: { slug: true } })
  if (!merchant) throw new MerchantAccessError()
  const updated = await withPublicDiscoveryInvalidation({
    target: { kind: 'catalog', merchantSlug: merchant.slug },
    edgeTags: { before: await getPublicEdgeTagsForMerchant(merchant.slug), after: () => getPublicEdgeTagsForMerchant(merchant.slug) },
    mutation: () => prisma.$transaction(async (tx) => {
      const row = await tx.merchantFrame.update({
        where: { id: input.frameId },
        data: {
          sku: normalized.sku,
          name: normalized.name,
          brand: normalized.brand,
          variant: normalized.variant,
          imageUrl: normalized.imageUrl,
          productUrl: normalized.productUrl,
          price: normalized.price,
          currency: normalized.currency,
          shape: normalized.shape ?? '',
          material: normalized.material,
          color: normalized.color,
          widthClass: normalized.widthClass,
          styleTags: normalized.styleTags,
          collectionTags: normalized.collectionTags,
          source: persistedSource,
          externalId: normalized.externalId,
          sourceNotes: normalized.sourceNotes,
          enrichmentStatus: normalized.enrichmentStatus,
        },
      })
      if (merchantCatalogItemIsReady(row)) {
        await recordMerchantActivationEventWithClient(tx, {
          merchantId: input.actor.merchantId,
          eventType: MERCHANT_ACTIVATION_EVENT.CATALOG_READY,
          source: 'SERVER',
          resourceId: row.id,
          metadata: { frame_id: row.id, ready: true },
        })
      }
      return row
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
  })
  await recordMerchantAgentOperation({ actor: input.actor, action: 'catalog.corrected', resourceType: 'MerchantFrame', resourceId: input.frameId, result: 'SUCCESS' })
  return publicFrame(updated)
}

export async function validateMerchantCatalog(input: { actor: MerchantActorContext }) {
  requireAgentScope(input.actor, 'catalog:read')
  const rows = await prisma.merchantFrame.findMany({ where: { merchantId: input.actor.merchantId }, orderBy: { id: 'asc' } })
  const items = rows.map(publicFrame)
  const valid = items.filter((frame) => frame.validation.valid)
  return { total: items.length, valid: valid.length, invalid: items.length - valid.length, items: items.map((frame) => ({ id: frame.id, sku: frame.sku, validation: frame.validation })) }
}

export async function importMerchantFrames(input: { actor: MerchantActorContext; frames: CatalogFrameInput[] }) {
  requireAgentScope(input.actor, 'catalog:write')
  if (input.frames.length === 0 || input.frames.length > MAX_CATALOG_IMPORT) {
    throw new MerchantOnboardingError('INVALID_CATALOG', `frames must contain between 1 and ${MAX_CATALOG_IMPORT} items.`)
  }
  const normalized = input.frames.map(normalizeFrameInput)
  normalized.forEach((frame) => assertCatalogProductImageOwner(frame.imageUrl, input.actor.merchantId))
  const identities = new Set<string>()
  for (const frame of normalized) {
    const identity = frame.sku
      ? `sku:${frame.sku}`
      : frame.externalId
        ? `external:${frame.source}:${frame.externalId}`
        : `url:${frame.productUrl}`
    if (identities.has(identity)) throw new MerchantOnboardingError('INVALID_CATALOG', 'Catalog identity values must be unique within an import.')
    identities.add(identity)
  }

  const merchant = await prisma.merchant.findUnique({ where: { id: input.actor.merchantId }, select: { slug: true, planCode: true, commercialStatus: true } })
  if (!merchant) throw new MerchantAccessError()
  const edgeTagsBefore = await getPublicEdgeTagsForMerchant(merchant.slug)
  const result = await withPublicDiscoveryInvalidation({
    target: { kind: 'catalog', merchantSlug: merchant.slug },
    edgeTags: {
      before: edgeTagsBefore,
      after: () => getPublicEdgeTagsForMerchant(merchant.slug),
    },
    mutation: () => prisma.$transaction(async (tx) => {
      // Serialize every Catalog import for this tenant before reading quota or
      // identities. READ COMMITTED gives the next statement a fresh snapshot
      // after a competing importer releases this row lock.
      await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Merchant" WHERE "id" = ${input.actor.merchantId} FOR UPDATE`
      if (isAgentMerchantActor(input.actor)) {
        const proposedCatalogIdentities = JSON.stringify(normalized.map((frame) => ({
          sku: frame.sku,
          source: frame.source ?? 'MANUAL',
          externalId: frame.externalId ?? null,
          productUrl: frame.productUrl ?? null,
        })))
        const liveLinked = await tx.$queryRaw<{ id: string }[]>`
          WITH tenant_experiences AS MATERIALIZED (
            SELECT "id", "status" FROM "Experience"
            WHERE "merchantId" = ${input.actor.merchantId} AND "type" IN ('STORE', 'CAMPAIGN')
            FOR UPDATE
          ), proposed AS MATERIALIZED (
            SELECT * FROM jsonb_to_recordset(${proposedCatalogIdentities}::jsonb)
              AS item("sku" text, "source" text, "externalId" text, "productUrl" text)
          )
          SELECT frame."id"
          FROM "ExperienceFrame" selected
          JOIN tenant_experiences experience ON experience."id" = selected."experienceId"
          JOIN "MerchantFrame" frame ON frame."id" = selected."merchantFrameId" AND frame."merchantId" = selected."merchantId"
          JOIN proposed ON (
            (proposed."sku" IS NOT NULL AND frame."sku" = proposed."sku")
            OR (proposed."externalId" IS NOT NULL AND frame."source"::text = proposed."source" AND frame."externalId" = proposed."externalId")
            OR (proposed."productUrl" IS NOT NULL AND frame."productUrl" = proposed."productUrl")
          )
          WHERE selected."merchantId" = ${input.actor.merchantId}
            AND selected."active" = TRUE
            AND experience."status" = 'ACTIVE'
          LIMIT 1
        `
        if (liveLinked.length) {
          throw new MerchantOnboardingError(
            'LIVE_CATALOG_UPDATE_REQUIRES_HUMAN',
            'An Agent cannot change a Catalog product selected by an active Store or Campaign. Ask the merchant to make the change in the authenticated workspace.',
            409,
          )
        }
      }
      const lockedMerchant = await tx.merchant.findUnique({
        where: { id: input.actor.merchantId },
        select: { planCode: true, commercialStatus: true },
      })
      if (!lockedMerchant) throw new MerchantAccessError()
      const ids: string[] = []
      let created = 0
      let updated = 0
      const canonicalPlan = isCanonicalMerchantCommercialFields(lockedMerchant)
      const catalogLimit = canonicalPlan ? getMerchantPlanDefinition(resolveMerchantPlanCode(lockedMerchant.planCode)).catalogItems : null
      const currentCatalogCount = catalogLimit === null
        ? 0
        : await tx.merchantFrame.count({ where: { merchantId: input.actor.merchantId } })
      for (const frame of normalized) {
        const identityFilters = [
          ...(frame.sku ? [{ sku: frame.sku }] : []),
          ...(frame.externalId ? [{ source: frame.source, externalId: frame.externalId }] : []),
          ...(frame.productUrl ? [{ productUrl: frame.productUrl }] : []),
        ]
        const existing = await tx.merchantFrame.findFirst({ where: { merchantId: input.actor.merchantId, OR: identityFilters } })
        if (existing?.status === 'INACTIVE') {
          throw new MerchantOnboardingError(
            'CATALOG_ARCHIVED_RESTORE_REQUIRED',
            'This product is archived. Restore it explicitly in Catalog before importing the same identity again.',
            409,
          )
        }
        if (!existing && catalogLimit !== null && currentCatalogCount + created >= catalogLimit) {
          throw new MerchantOnboardingError(
            'CATALOG_LIMIT_REACHED',
            `Catalog capacity changed before this import completed. Your plan allows up to ${catalogLimit} items; no products were added. Revise the source and inspect again.`,
            409,
          )
        }
        const data = {
          name: frame.name,
          brand: frame.brand,
          variant: frame.variant,
          imageUrl: frame.imageUrl,
          productUrl: frame.productUrl,
          price: frame.price,
          currency: frame.currency,
          shape: frame.shape ?? '',
          material: frame.material,
          color: frame.color,
          widthClass: frame.widthClass,
          styleTags: frame.styleTags,
          collectionTags: frame.collectionTags,
          source: frame.source ?? 'MANUAL',
          externalId: frame.externalId,
          sourceNotes: frame.sourceNotes,
          status: 'ACTIVE' as const,
          enrichmentStatus: frame.enrichmentStatus,
        }
        const row = existing
          ? await tx.merchantFrame.update({ where: { id: existing.id }, data })
          : await tx.merchantFrame.create({ data: { ...data, merchantId: input.actor.merchantId, sku: frame.sku } })
        ids.push(row.id)
        if (existing) updated += 1
        else {
          created += 1
          await recordMerchantActivationEventWithClient(tx, {
            merchantId: input.actor.merchantId,
            eventType: MERCHANT_ACTIVATION_EVENT.FIRST_ITEM_ADDED,
            source: 'SERVER',
            resourceId: row.id,
            metadata: { frame_id: row.id },
          })
        }
        if (merchantCatalogItemIsReady(row)) {
          await recordMerchantActivationEventWithClient(tx, {
            merchantId: input.actor.merchantId,
            eventType: MERCHANT_ACTIVATION_EVENT.CATALOG_READY,
            source: 'SERVER',
            resourceId: row.id,
            metadata: { frame_id: row.id, ready: true },
          })
        }
      }
      return { ids, created, updated }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }),
  })
  await recordMerchantAgentOperation({ actor: input.actor, action: 'catalog.imported', resourceType: 'MerchantFrame', result: 'SUCCESS' })
  logger.info('store', 'Merchant catalog import completed', {
    merchantId: input.actor.merchantId,
    actorId: input.actor.actorId,
    candidateCount: normalized.length,
    importApprovedCount: normalized.length,
    created: result.created,
    updated: result.updated,
    result: 'SUCCESS',
  })
  return { ...result, imported: result.created + result.updated }
}

async function getMerchant(input: { actor: MerchantActorContext }) {
  return getMerchantProfile({ actor: input.actor })
}

async function findStore(merchantId: string, storeId?: string) {
  const include = { frames: { where: { active: true }, orderBy: { sortOrder: 'asc' as const } } }
  // Explicit edits must remain pinned to their caller-provided, tenant-owned ID.
  if (storeId) {
    return prisma.experience.findFirst({ where: { merchantId, type: 'STORE', id: storeId }, include })
  }

  // Public discovery selects the first ACTIVE Store by slug (then updatedAt).
  // Never let an unordered Owner Workspace findFirst target a different Hero
  // or Journey from the Store that real shoppers are currently seeing.
  const liveStore = await prisma.experience.findFirst({
    where: { merchantId, type: 'STORE', status: 'ACTIVE' },
    orderBy: [{ slug: 'asc' }, { updatedAt: 'desc' }],
    include,
  })
  if (liveStore) return liveStore

  // Mirror the public read model's deterministic newest Store fallback when
  // there is no ACTIVE Store yet (Draft/private onboarding).
  return prisma.experience.findFirst({
    where: { merchantId, type: 'STORE' },
    orderBy: [{ updatedAt: 'desc' }],
    include,
  })
}

async function getActiveFrames(merchantId: string, frameIds?: string[]) {
  return prisma.merchantFrame.findMany({
    where: { merchantId, status: 'ACTIVE', ...(frameIds ? { id: { in: frameIds } } : {}) },
    orderBy: { id: 'asc' },
  })
}

function storeReadiness(frames: FrameForValidation[], expectedCount = frames.length) {
  const checks = frames.map((frame) => {
    const recommendation = validateCatalogFrame(frame)
    const display = validateMerchantFrameStoreReadiness(frame)
    return {
      frameId: frame.id,
      storeEligible: display.storeEligible,
      recommendationReady: recommendation.recommendationReady,
      issues: display.issues,
      recommendationIssues: recommendation.recommendationIssues,
    }
  })
  const blockingIssues = checks.filter((check) => !check.storeEligible).map((check) => ({ frameId: check.frameId, issues: check.issues }))
  if (frames.length !== expectedCount) blockingIssues.push({ frameId: 'unknown', issues: ['FRAME_NOT_FOUND_OR_INACTIVE'] })
  const readyFrameCount = checks.filter((check) => check.storeEligible).length
  return { ready: expectedCount > 0 && frames.length === expectedCount && blockingIssues.length === 0, frameCount: expectedCount, readyFrameCount, blockingIssues, checks }
}

function storeWorkspaceFrame(frame: MerchantFrame): MerchantStoreWorkspaceFrame {
  return {
    id: frame.id,
    sku: frame.sku,
    externalId: frame.externalId,
    productUrl: frame.productUrl,
    name: frame.name,
    brand: frame.brand,
    imageUrl: frame.imageUrl,
    price: frame.price,
    currency: frame.currency,
    shape: frame.shape,
    source: frame.source,
    status: frame.status,
    enrichmentStatus: frame.enrichmentStatus,
    validation: validateMerchantFrameReadiness(frame),
    storeReadiness: validateMerchantFrameStoreReadiness(frame),
  }
}

export async function getMerchantStoreWorkspace(input: { actor: MerchantActorContext }): Promise<MerchantStoreWorkspace> {
  requireAgentScope(input.actor, 'experience:read')
  const merchant = await getMerchant(input)
  const [store, catalog, capabilitySource] = await Promise.all([
    findStore(input.actor.merchantId),
    prisma.merchantFrame.findMany({ where: { merchantId: input.actor.merchantId, status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
    prisma.merchant.findUnique({ where: { id: input.actor.merchantId }, select: {
      tryOnEnabled: true, compareEnabled: true, classification: true, pilotType: true,
      referenceData: true, sponsoredUsagePolicyKey: true,
      planCode: true, commercialStatus: true, commercialStage: true, pricingVersion: true,
      entitlementVersion: true, commerceSessionAllowance: true, standardRenderAllowance: true,
      premiumRenderAllowance: true, campaignAllowance: true, entitlementEffectiveFrom: true,
      billingPeriodEnd: true, commercialExceptionCode: true, commercialAddOns: true, createdAt: true,
    } }),
  ])
  const commercialCapability = capabilitySource
    ? await getMerchantCommercialCapability({ merchantId: input.actor.merchantId }).catch(() => null)
    : null
  const capabilities = {
    tryOnEnabled: (capabilitySource?.tryOnEnabled ?? true) && Boolean(commercialCapability?.decisions.GENERATIVE_TRY_ON.allowed),
    compareEnabled: (capabilitySource?.compareEnabled ?? true) && Boolean(commercialCapability?.decisions.COMPARE.allowed),
    kioskDeliveryEnabled: commercialCapability?.decisions.KIOSK_DELIVERY.allowed ?? false,
    sessionTryOnLimitsEnabled: true,
  }
  const selectedFrameIds = new Set(store?.frames.map((frame) => frame.merchantFrameId) ?? [])
  return {
    store: store ? {
      id: store.id,
      slug: store.slug,
      name: store.name,
      status: store.status,
      headline: store.headline,
      description: store.description,
      publicPath: `/en/store/${merchant.slug}`,
      selectedFrameIds: store.frames.map((frame) => frame.merchantFrameId),
      searchVisibility: resolveExperienceSearchReadiness({
        merchant: {
          ...merchant,
          pilotType: capabilitySource?.pilotType,
          referenceData: capabilitySource?.referenceData,
          sponsoredUsagePolicyKey: capabilitySource?.sponsoredUsagePolicyKey,
        },
        experience: store,
        // Match the public collection: an inactive catalog row must not count
        // merely because its ExperienceFrame selection still exists.
        frames: catalog.filter((frame) => frame.status === 'ACTIVE' && selectedFrameIds.has(frame.id)),
      }),
      journeyPolicy: resolveDecisionJourneyPolicy(store.journeyPolicy),
      effectiveJourneyPolicy: resolvePublicDecisionJourney(capabilities, store),
      deliveryPolicy: resolveExperienceDeliveryPolicy(store.deliveryPolicy),
      sessionTryOnLimit: resolveSessionTryOnLimit(store.sessionTryOnLimit),
      presentationMode: resolvePresentationMode({ experienceType: 'STORE', persistedPresentationMode: store.presentationMode }),
      primaryCtaType: store.primaryCtaType,
      primaryCtaLabel: store.primaryCtaLabel,
      primaryCtaUrl: store.primaryCtaUrl,
      secondaryCtaType: store.secondaryCtaType,
      secondaryCtaLabel: store.secondaryCtaLabel,
      secondaryCtaUrl: store.secondaryCtaUrl,
    } : null,
    capabilities,
    catalog: catalog.map(storeWorkspaceFrame),
  }
}

export async function getOnboardingStatus(input: { actor: MerchantActorContext }) {
  requireAgentScope(input.actor, 'merchant:read')
  const merchant = await getMerchant(input)
  const [totalFrames, activeFrames, store] = await Promise.all([
    prisma.merchantFrame.count({ where: { merchantId: input.actor.merchantId } }),
    getActiveFrames(input.actor.merchantId),
    findStore(input.actor.merchantId),
  ])
  const readyFrames = activeFrames.filter((frame) => validateCatalogFrame(frame).valid)
  const storeEligibleFrames = activeFrames.filter((frame) => validateMerchantFrameStoreReadiness(frame).storeEligible)
  const selectedFrames = store ? await getActiveFrames(input.actor.merchantId, store.frames.map((frame) => frame.merchantFrameId)) : []
  const selectionReadiness = storeReadiness(selectedFrames, store?.frames.length ?? 0)
  return {
    merchant: { id: merchant.id, slug: merchant.slug, name: merchant.name, status: merchant.status },
    catalog: { totalFrames, activeFrames: activeFrames.length, readyFrames: readyFrames.length },
    store: store ? { id: store.id, slug: store.slug, status: store.status, frameCount: store.frames.length, readyFrameCount: selectionReadiness.readyFrameCount, publicPath: `/en/store/${merchant.slug}` } : null,
    readyToPublish: Boolean(store && selectionReadiness.ready && store.frames.length > 0),
    blockers: [
      ...(totalFrames === 0 ? ['CATALOG_EMPTY'] : []),
      ...(activeFrames.length === 0 ? ['NO_ACTIVE_FRAMES'] : []),
      ...(storeEligibleFrames.length === 0 ? ['NO_VALID_FRAMES'] : []),
      ...(!store ? ['STORE_NOT_CREATED'] : []),
      ...(store && store.frames.length === 0 ? ['STORE_HAS_NO_FRAMES'] : []),
      ...(store && store.frames.length > 0 && !selectionReadiness.ready ? ['STORE_HAS_INVALID_FRAMES'] : []),
    ],
  }
}

export async function createMerchantStore(input: { actor: MerchantActorContext; name?: string; headline?: string; description?: string }) {
  requireAgentScope(input.actor, 'experience:write')
  const merchant = await getMerchant(input)
  const name = cleanText(input.name) ?? defaultStoreName(merchant.name)
  const headline = cleanText(input.headline)
  const description = cleanText(input.description)
  if (name.length > 120) throw new MerchantOnboardingError('INVALID_STORE_DETAILS', 'Store name cannot exceed 120 characters.')
  if (headline && headline.length > 240) throw new MerchantOnboardingError('INVALID_STORE_DETAILS', 'Store headline cannot exceed 240 characters.')
  if (description && description.length > 5000) throw new MerchantOnboardingError('INVALID_STORE_DETAILS', 'Store description cannot exceed 5,000 characters.')
  const transactionResult = await withPublicDiscoveryInvalidation({
    target: { kind: 'experience', merchantSlug: merchant.slug, experienceSlug: null },
    invalidate: (result) => result.created,
    mutation: () => prisma.$transaction(async (tx) => {
      const existing = await tx.experience.findFirst({ where: { merchantId: input.actor.merchantId, type: 'STORE' }, include: { frames: { where: { active: true } } } })
      if (existing) return { store: existing, created: false }
      const created = await tx.experience.create({
        data: {
          merchantId: input.actor.merchantId,
          type: 'STORE',
          slug: 'store',
          name,
          headline,
          description,
          status: 'DRAFT',
        },
        include: { frames: { where: { active: true } } },
      })
      return { store: created, created: true }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
  })
  await recordMerchantAgentOperation({ actor: input.actor, action: 'store.created', resourceType: 'Experience', resourceId: transactionResult.store.id })
  return { id: transactionResult.store.id, slug: transactionResult.store.slug, status: transactionResult.store.status, name: transactionResult.store.name, created: transactionResult.created, publicPath: `/en/store/${merchant.slug}` }
}

export async function updateMerchantStore(input: {
  actor: MerchantActorContext
  storeId: string
  name?: string
  headline?: string | null
  description?: string | null
  journeyPolicy?: DecisionJourneyPolicy
  deliveryPolicy?: ExperienceDeliveryPolicy
  sessionTryOnLimit?: 1 | 2 | 4
  presentationMode?: PresentationMode
  primaryCtaType?: string | null
  primaryCtaLabel?: string | null
  primaryCtaUrl?: string | null
  secondaryCtaType?: string | null
  secondaryCtaLabel?: string | null
  secondaryCtaUrl?: string | null
}) {
  requireAgentScope(input.actor, 'experience:write')
  const store = await prisma.experience.findFirst({
    where: { id: input.storeId, merchantId: input.actor.merchantId, type: 'STORE' },
    select: {
      id: true, slug: true, name: true, status: true, headline: true, description: true,
      journeyPolicy: true, deliveryPolicy: true, sessionTryOnLimit: true, presentationMode: true,
      primaryCtaType: true, primaryCtaLabel: true, primaryCtaUrl: true,
      secondaryCtaType: true, secondaryCtaLabel: true, secondaryCtaUrl: true,
    },
  })
  if (!store) throw new MerchantAccessError()
  const name = input.name === undefined ? store.name : cleanText(input.name)
  if (!name || name.length > 120) throw new MerchantOnboardingError('INVALID_STORE_DETAILS', 'Store name must be between 1 and 120 characters.')
  const headline = input.headline === undefined ? store.headline : cleanText(input.headline)
  const description = input.description === undefined ? store.description : cleanText(input.description)
  if (headline && headline.length > 240) throw new MerchantOnboardingError('INVALID_STORE_DETAILS', 'Store headline cannot exceed 240 characters.')
  if (description && description.length > 5000) throw new MerchantOnboardingError('INVALID_STORE_DETAILS', 'Store description cannot exceed 5,000 characters.')
  const merchant = await prisma.merchant.findUnique({ where: { id: input.actor.merchantId }, select: { slug: true } })
  if (!merchant) throw new MerchantAccessError()
  const patch = {
    name, headline, description,
    ...(input.journeyPolicy !== undefined ? { journeyPolicy: input.journeyPolicy } : {}),
    ...(input.deliveryPolicy !== undefined ? { deliveryPolicy: input.deliveryPolicy } : {}),
    ...(input.sessionTryOnLimit !== undefined ? { sessionTryOnLimit: input.sessionTryOnLimit } : {}),
    ...(input.presentationMode !== undefined ? { presentationMode: input.presentationMode } : {}),
    ...(input.primaryCtaType !== undefined ? { primaryCtaType: input.primaryCtaType } : {}),
    ...(input.primaryCtaLabel !== undefined ? { primaryCtaLabel: input.primaryCtaLabel } : {}),
    ...(input.primaryCtaUrl !== undefined ? { primaryCtaUrl: input.primaryCtaUrl } : {}),
    ...(input.secondaryCtaType !== undefined ? { secondaryCtaType: input.secondaryCtaType } : {}),
    ...(input.secondaryCtaLabel !== undefined ? { secondaryCtaLabel: input.secondaryCtaLabel } : {}),
    ...(input.secondaryCtaUrl !== undefined ? { secondaryCtaUrl: input.secondaryCtaUrl } : {}),
  }
  const meaningfulChange = Object.entries(patch).some(([field, value]) => {
    if (field === 'name') return value !== store.name
    if (field === 'headline') return value !== store.headline
    if (field === 'description') return value !== store.description
    const previous = store[field as keyof typeof store]
    return JSON.stringify(value) !== JSON.stringify(previous)
  })
  const updated = await experienceCommands.updateSharedConfiguration({
    merchantId: input.actor.merchantId,
    experienceId: store.id,
    expectedType: 'STORE',
    patch,
    draftOnly: isAgentMerchantActor(input.actor),
    afterUpdate: async (tx) => {
      if (meaningfulChange) {
        await recordMerchantActivationEventWithClient(tx as Prisma.TransactionClient, {
          merchantId: input.actor.merchantId,
          eventType: MERCHANT_ACTIVATION_EVENT.STORE_CONFIGURED,
          source: 'SERVER',
          resourceId: store.id,
          metadata: { store_id: store.id },
        })
      }
    },
  })
  const updatedStore = updated as { id: string; slug: string; name: string; status: string; headline: string | null; description: string | null }
  await recordMerchantAgentOperation({ actor: input.actor, action: 'store.updated', resourceType: 'Experience', resourceId: store.id })
  return { id: updatedStore.id, slug: updatedStore.slug, name: updatedStore.name, status: updatedStore.status, headline: updatedStore.headline, description: updatedStore.description, publicPath: `/en/store/${merchant.slug}` }
}

export async function setMerchantStoreFrames(input: { actor: MerchantActorContext; storeId: string; frameIds: string[] }) {
  requireAgentScope(input.actor, 'experience:write')
  if (input.frameIds.length > MAX_STORE_FRAMES) throw new MerchantOnboardingError('INVALID_STORE_FRAMES', `frameIds cannot exceed ${MAX_STORE_FRAMES} items.`)
  const frameIds = [...new Set(input.frameIds)]
  const store = await findStore(input.actor.merchantId, input.storeId)
  if (!store) throw new MerchantAccessError()
  const merchant = await prisma.merchant.findUnique({ where: { id: input.actor.merchantId }, select: { slug: true } })
  if (!merchant) throw new MerchantAccessError()
  const frames = await getActiveFrames(input.actor.merchantId, frameIds)
  if (frames.length !== frameIds.length) throw new MerchantAccessError()
  const previouslySelected = new Set(store.frames.map((frame) => frame.merchantFrameId))
  const newlySelectedIneligible = frames.find((frame) =>
    !previouslySelected.has(frame.id) && !validateMerchantFrameStoreReadiness(frame).storeEligible,
  )
  if (newlySelectedIneligible) {
    throw new MerchantOnboardingError('STORE_FRAME_NOT_ELIGIBLE', 'This product is not ready to appear in your Store. Review it in Catalog or choose another product.', 409)
  }
  await experienceCommands.replaceCatalogSelection({
    merchantId: input.actor.merchantId,
    experienceId: store.id,
    expectedType: 'STORE',
    frameIds,
    draftOnly: isAgentMerchantActor(input.actor),
    afterReplace: async (tx) => {
      if (frameIds.length) {
        await recordMerchantActivationEventWithClient(tx as Prisma.TransactionClient, {
          merchantId: input.actor.merchantId,
          eventType: MERCHANT_ACTIVATION_EVENT.STORE_CONFIGURED,
          source: 'SERVER',
          resourceId: store.id,
          metadata: { store_id: store.id, frame_count: frameIds.length },
        })
      }
    },
  })
  await recordMerchantAgentOperation({ actor: input.actor, action: 'store.frames_updated', resourceType: 'Experience', resourceId: store.id })
  return { storeId: store.id, frameIds, frameCount: frameIds.length }
}

export async function previewMerchantStore(input: {
  actor: MerchantActorContext
  storeId: string
  previewMembership?: MerchantAuthorization
}) {
  requireAgentScope(input.actor, 'experience:read')
  const store = await findStore(input.actor.merchantId, input.storeId)
  if (!store) throw new MerchantAccessError()
  const activeFrames = await getActiveFrames(input.actor.merchantId, store.frames.map((frame) => frame.merchantFrameId))
  const activeFramesById = new Map(activeFrames.map((frame) => [frame.id, frame]))
  const frames = store.frames.map((frame) => activeFramesById.get(frame.merchantFrameId)).filter((frame): frame is (typeof activeFrames)[number] => Boolean(frame))
  const readiness = storeReadiness(frames, store.frames.length)
  const merchant = await getMerchant(input)
  const previewFrames: MerchantStorePreviewFrame[] = frames.map((frame) => ({
    id: frame.id,
    name: frame.name,
    imageUrl: frame.imageUrl,
    shape: frame.shape,
    color: frame.color,
    productBrand: frame.brand || merchant.name,
  }))
  // Only the authenticated merchant UI requests a saved theme. Agent previews keep their existing contract.
  const member = input.previewMembership
  const publishedDesign = member && input.actor.actorType === 'HUMAN' &&
    member.userId === input.actor.actorId && member.merchantId === input.actor.merchantId &&
    member.membershipId === input.actor.membershipId
    ? await (await import('./store-design')).getMerchantPreviewDesign(member, store.id)
    : null
  return {
    ...(publishedDesign ? { publishedDesign } : {}),
    store: {
      id: store.id,
      name: store.name,
      status: store.status,
      headline: store.headline,
      description: store.description,
      publicPath: `/en/store/${merchant.slug}`,
    },
    frameCount: store.frames.length,
    frames: previewFrames,
    readiness,
    preview: { sideEffectFree: true, publicPath: `/en/store/${merchant.slug}` },
  }
}

export async function publishMerchantStore(input: { actor: MerchantActorContext; storeId: string; approved: boolean }) {
  requireAgentScope(input.actor, 'experience:write')
  if (!input.approved) throw new MerchantOnboardingError('PUBLISH_APPROVAL_REQUIRED', 'Publishing requires explicit approval.', 400)
  const store = await findStore(input.actor.merchantId, input.storeId)
  if (!store) throw new MerchantAccessError()
  const merchant = await prisma.merchant.findUnique({ where: { id: input.actor.merchantId }, select: { slug: true } })
  if (!merchant) throw new MerchantAccessError()
  const frames = await getActiveFrames(input.actor.merchantId, store.frames.map((frame) => frame.merchantFrameId))
  const readiness = storeReadiness(frames, store.frames.length)
  if (!readiness.ready || store.frames.length === 0) throw new MerchantOnboardingError('STORE_NOT_READY', 'Store is not ready to publish.', 409)
  const published = store.status === 'ACTIVE'
    ? store
    : await experienceCommands.updateSharedConfiguration({
      merchantId: input.actor.merchantId,
      experienceId: store.id,
      expectedType: 'STORE',
      patch: { status: 'ACTIVE' },
      afterUpdate: async (tx) => {
        await recordMerchantActivationEventWithClient(tx as Prisma.TransactionClient, {
          merchantId: input.actor.merchantId,
          eventType: MERCHANT_ACTIVATION_EVENT.STORE_PUBLISHED,
          source: 'SERVER',
          resourceId: store.id,
          metadata: { store_id: store.id },
        })
      },
    })
  const publishedStore = published as typeof store
  await recordMerchantAgentOperation({ actor: input.actor, action: 'store.published', resourceType: 'Experience', resourceId: store.id })
  return { id: publishedStore.id, status: publishedStore.status, publicPath: `/en/store/${merchant.slug}`, approvalRecorded: true }
}

export const merchantOnboarding = { getMerchant, getOnboardingStatus, listMerchantFrames, getMerchantCatalogWorkspace, validateMerchantCatalog, importMerchantFrames, updateMerchantFrame, getMerchantStoreWorkspace, createMerchantStore, updateMerchantStore, setMerchantStoreFrames, previewMerchantStore, publishMerchantStore }
