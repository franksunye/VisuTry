import { createHash } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { invalidatePublicDiscovery } from '@/modules/store/application/public-discovery-invalidation'
import { baseDesign, parseDesign, type Design, type DesignState } from '../domain/store-design'
import { DesignError, assertFreshDesign, parseDesignAction } from '../domain/store-design-command'
import { normalizeBrandAccent, normalizeBrandMediaUrl } from '../domain/merchant-brand-kit'
import { requireMerchantMembership, type MerchantAuthorization } from './merchant-access'
import { checkDesignAssets, publishDesignAssets } from './design-assets'

type Tx = Prisma.TransactionClient
type Snapshot = { schemaVersion: number; themeVersion: number; design: Prisma.JsonValue }
const revisionFields = { schemaVersion: true, themeVersion: true, design: true } as const
const notFound = () => new DesignError('DESIGN_NOT_FOUND', 404)

function snapshot(row: Snapshot): Design {
  if (row.themeVersion !== 1 || row.schemaVersion !== 1) throw new DesignError('DESIGN_UNSUPPORTED', 409)
  return parseDesign(row.design)
}

/** Public read deliberately never selects a draft, even for an authenticated visitor. */
export function getPublishedDesign(merchantId: string, experienceId: string): Promise<Design | null> {
  return readPublishedDesign(merchantId, experienceId)
}

/** A private Store can have a published design before the Store itself goes live. */
export async function getMerchantPreviewDesign(member: MerchantAuthorization, experienceId: string): Promise<Design | null> {
  if (!member.userId || !member.merchantId || !member.membershipId || !experienceId) return null
  return readPublishedDesign(member.merchantId, experienceId, member)
}

async function readPublishedDesign(merchantId: string, experienceId: string, member?: MerchantAuthorization): Promise<Design | null> {
  try {
    const row = await prisma.storeDesign.findFirst({
      where: {
        merchantId, experienceId, publishedVersion: { not: null },
        experience: {
          type: 'STORE',
          status: member ? { in: ['DRAFT', 'ACTIVE'] } : 'ACTIVE',
          merchant: {
            status: 'ACTIVE', slug: { not: 'visutry-demo-optical' },
            ...(member ? { memberships: { some: {
              id: member.membershipId, userId: member.userId, role: { in: ['OWNER', 'ADMIN'] },
            } } } : {}),
          },
        },
      },
      select: { published: { select: revisionFields } },
    })
    if (!row?.published) return null
    // On an unsupported future theme (e.g. a code rollback), serve the legacy storefront.
    try { return snapshot(row.published) } catch { return null }
  } catch (error) {
    // The Cloudflare read provider uses a Prisma stub. An older DB can also serve
    // the legacy page before the additive migration. Never swallow connectivity
    // errors here: ISR should keep its last good response on transient failures.
    const code = error && typeof error === 'object' && 'code' in error ? error.code : null
    if (code === 'P2021' || code === 'P2022' ||
        (error instanceof Error && error.message === 'Prisma is not available in the Cloudflare runtime; use a direct Neon provider')) {
      return null
    }
    throw error
  }
}

function field(value: string | null, max: number) {
  const clean = Array.from(value ?? '', c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c).join('').trim()
  // Slice by the editor's UTF-16 limit without cutting a surrogate pair.
  return clean.slice(0, max).replace(/[\uD800-\uDBFF]$/, '')
}

function seedFromStore(store: {
  merchantId: string; id: string; headline: string | null; description: string | null; heroAssetUrl: string | null
  merchant: { name: string; logoUrl: string | null; accentColor: string | null }
}): Design {
  const design = baseDesign()
  const { merchant, merchantId } = store
  design.name = field(merchant.name, 28)
  design.headline = field(store.headline, 54)
  design.body = field(store.description, 145)
  // Old imports may contain external URLs or retired colors. Never bypass the kit allowlist.
  try { design.ink = normalizeBrandAccent(merchant.accentColor) ?? '' } catch { /* use theme */ }
  try { design.logo = normalizeBrandMediaUrl(merchant.logoUrl, merchantId, 'logo') ?? '' } catch { /* wordmark */ }
  try { design.hero = normalizeBrandMediaUrl(store.heroAssetUrl, merchantId, 'hero', store.id) ?? '' } catch { /* theme */ }
  return design
}

/** A single MVCC snapshot keeps the CAS token, working copy and history consistent. */
export async function getDesignState(userId: string, merchantId: string, experienceId: string): Promise<DesignState> {
  return prisma.$transaction(async tx => {
    await requireMerchantMembership({ userId, merchantId, roles: ['OWNER', 'ADMIN'], repository: tx.merchantMembership })
    const store = await tx.experience.findFirst({
      where: { id: experienceId, merchantId, type: 'STORE', status: { in: ['DRAFT', 'ACTIVE'] }, merchant: { status: 'ACTIVE', slug: { not: 'visutry-demo-optical' } } },
      select: {
        id: true, merchantId: true, headline: true, description: true, heroAssetUrl: true,
        merchant: { select: { name: true, logoUrl: true, accentColor: true } },
        design: {
          select: {
            draftVersion: true, draft: true, syncPending: true,
            revisions: {
              orderBy: { version: 'desc' }, take: 50,
              select: { ...revisionFields, version: true, publishedAt: true },
            },
          },
        },
      },
    })
    if (!store) throw notFound()
    const state = store.design
    return {
      draft: state ? parseDesign(state.draft) : seedFromStore(store),
      draftVersion: state?.draftVersion ?? 0,
      versions: state?.revisions.map(r => ({ n: r.version, time: r.publishedAt.toISOString(), v: snapshot(r) })) ?? [],
      syncPending: state?.syncPending ?? false,
    }
  }, { isolationLevel: 'RepeatableRead', maxWait: 10000, timeout: 15000 })
}

async function lockStore(tx: Tx, userId: string, merchantId: string, experienceId: string) {
  // The Experience row also serializes first writes when there isn't a draft row yet.
  // Holding membership/merchant locks until commit closes the revocation/status race.
  const [store] = await tx.$queryRaw<{ slug: string; active: boolean; brandName: string; storeName: string }[]>`
    SELECT m."slug", m."name" AS "brandName", e."name" AS "storeName", e."status" = 'ACTIVE' AS active
    FROM "Experience" e
    JOIN "Merchant" m ON m."id" = e."merchantId"
    JOIN "MerchantMembership" a ON a."merchantId" = m."id"
    WHERE e."id" = ${experienceId} AND e."merchantId" = ${merchantId}
      AND e."type" = 'STORE' AND e."status" IN ('DRAFT', 'ACTIVE')
      AND m."status" = 'ACTIVE' AND m."slug" <> 'visutry-demo-optical'
      AND a."userId" = ${userId} AND a."role" = 'OWNER'
    FOR UPDATE OF e FOR SHARE OF m, a`
  if (!store) throw notFound()
  return store
}

/** Cache invalidation is post-commit. A failed or stale acknowledgement cannot roll back
 * a release or mark a newer one as synchronized. A retry only refreshes the current store. */
async function syncStore(merchantId: string, experienceId: string, version: number, merchantSlug: string) {
  try {
    const result = await invalidatePublicDiscovery({ target: { kind: 'experience', merchantSlug, experienceSlug: null } })
    if (!result.publicHtmlPurge.success && (result.publicHtmlPurge.attempted || process.env.APP_ENV !== 'local')) return
    await prisma.storeDesign.updateMany({
      where: { merchantId, experienceId, publishedVersion: version, syncPending: true },
      data: { syncPending: false },
    })
  } catch {
    // Keep syncPending durable. The authenticated retry action requires no repeat publication.
  }
}

export async function mutateDesign(userId: string, merchantId: string, experienceId: string, input: unknown): Promise<DesignState> {
  const cmd = parseDesignAction(input)
  const key = { merchantId, experienceId }
  const where = { experienceId_merchantId: key }
  const sync = await prisma.$transaction(async tx => {
    const store = await lockStore(tx, userId, merchantId, experienceId)
    const current = await tx.storeDesign.findUnique({ where })
    const retry = current?.syncPending && current.publishedVersion
      ? { version: current.publishedVersion, slug: store.slug } : null
    const requestHash = createHash('sha256').update(JSON.stringify(cmd)).digest('hex')
    if (cmd.action === 'publish') {
      const existing = await tx.storeDesignRevision.findUnique({
        where: { experienceId_merchantId_requestId: { ...key, requestId: cmd.requestId } },
        select: { publishedBy: true, requestHash: true },
      })
      if (existing) {
        if (existing.publishedBy !== userId || existing.requestHash !== requestHash) {
          throw new DesignError('DESIGN_REQUEST_REUSED', 409)
        }
        return retry
      }
    }
    assertFreshDesign(cmd, current)
    if (cmd.action === 'sync') return retry

    let draft = cmd.design
    if (cmd.action === 'restore' && cmd.revision) {
      const prior = await tx.storeDesignRevision.findUnique({
        where: { experienceId_merchantId_version: { ...key, version: cmd.revision } },
        select: revisionFields,
      })
      if (!prior) throw notFound()
      draft = snapshot(prior)
    }
    if (!draft && current && cmd.action === 'publish') draft = parseDesign(current.draft)
    if (!draft) throw new DesignError('DESIGN_REQUIRED')
    await checkDesignAssets(tx, merchantId, experienceId, draft)
    if (cmd.action === 'publish') {
      // The empty editor field means inherit the current brand. Freeze it so
      // future global renames cannot silently change a published Store revision.
      draft.name = draft.name.trim() || field(store.brandName, 28) || field(store.storeName, 28) || 'Eyewear'
      draft = await publishDesignAssets(tx, merchantId, experienceId, draft)
    }

    const update = { draft, draftVersion: cmd.draftVersion + 1, updatedBy: userId }
    await tx.storeDesign.upsert({ where, create: { ...key, ...update }, update })
    const version = cmd.publishedVersion + 1
    if (cmd.action === 'publish') {
      await tx.storeDesignRevision.create({
        data: { ...key, design: draft, version, requestHash, requestId: cmd.requestId, publishedBy: userId },
      })
      // Publishing a design does not activate a Store or change any commerce policy.
      await tx.storeDesign.update({ where, data: { publishedVersion: version, syncPending: store.active } })
    }
    await tx.merchantOperationAudit.create({
      data: {
        merchantId, actorType: 'HUMAN', actorId: userId,
        action: 'store.design.' + cmd.action, resourceType: 'STORE_DESIGN', resourceId: experienceId,
        result: cmd.action === 'restore' ? 'RESTORED_V' + cmd.revision : 'SUCCESS',
      },
    })
    return cmd.action === 'publish' && store.active ? { version, slug: store.slug } : null
  })
  if (sync) await syncStore(merchantId, experienceId, sync.version, sync.slug)
  return getDesignState(userId, merchantId, experienceId)
}
