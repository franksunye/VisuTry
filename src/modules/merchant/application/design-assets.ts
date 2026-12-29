import type { Prisma } from '@prisma/client'
import { BrandKitError, normalizeBrandMediaUrl } from '../domain/merchant-brand-kit'
import { designAssetId, designAssetPath, isTheme, type Design } from '../domain/store-design'

export async function checkDesignAssets(
  tx: Prisma.TransactionClient,
  merchantId: string,
  experienceId: string,
  design: Design,
) {
  for (const kind of ['hero', 'logo'] as const) {
    const value = design[kind]
    if (!value || (kind === 'hero' && isTheme(value))) continue
    const id = designAssetId(value)
    if (!id) {
      // Only immutable legacy Brand Kit media with a matching tenant path is reusable.
      normalizeBrandMediaUrl(value, merchantId, kind, experienceId)
      continue
    }
    const asset = await tx.storeDesignAsset.findFirst({
      where: { id, merchantId, experienceId, kind },
      select: { id: true },
    })
    if (!asset) throw new BrandKitError('INVALID_BRAND_MEDIA', 'Choose an image from this store.')
  }
}

export async function publishDesignAssets(
  tx: Prisma.TransactionClient,
  merchantId: string,
  experienceId: string,
  design: Design,
): Promise<Design> {
  const ids = [design.hero, design.logo].map(designAssetId).filter((id): id is string => !!id)
  if (ids.length)
    await tx.storeDesignAsset.updateMany({
      where: { merchantId, experienceId, id: { in: ids }, publishedAt: null },
      data: { publishedAt: new Date() },
    })
  return design
}

// Serialize the tenant quota with draft saves and preserve all historical references.
export async function stageDesignAsset(
  tx: Prisma.TransactionClient,
  input: {
    id: string
    userId: string
    merchantId: string
    experienceId: string
    kind: 'hero' | 'logo'
    mime: string
    bytes: Uint8Array<ArrayBuffer>
  },
) {
  const { id, userId, merchantId, experienceId, kind, mime, bytes } = input
  const [row] = await tx.$queryRaw<{ id: string }[]>`
    SELECT e."id" FROM "Experience" e JOIN "MerchantMembership" a ON a."merchantId"=e."merchantId"
    JOIN "Merchant" m ON m."id"=e."merchantId"
    WHERE e."id"=${experienceId} AND e."merchantId"=${merchantId}
      AND e."type"='STORE' AND e."status" IN ('DRAFT','ACTIVE') AND m."status"='ACTIVE' AND m."slug" <> 'visutry-demo-optical'
      AND a."userId"=${userId} AND a."role"='OWNER'
    FOR UPDATE OF e FOR SHARE OF m,a`
  if (!row) throw new BrandKitError('EXPERIENCE_NOT_FOUND', 'Store not found.', 404)
  const key = { merchantId, experienceId }
  const stored = await tx.storeDesign.findUnique({
    where: { experienceId_merchantId: key },
    select: { draft: true },
  })
  const draft = stored?.draft as Partial<Design> | undefined
  const keep = [draft?.hero, draft?.logo].map((v) => v && designAssetId(v)).filter((v): v is string => !!v)
  await tx.storeDesignAsset.deleteMany({
    where: {
      ...key,
      publishedAt: null,
      id: { notIn: keep },
      createdAt: { lt: new Date(Date.now() - 86400000) },
    },
  })
  const used = await tx.storeDesignAsset.aggregate({ where: key, _sum: { size: true }, _count: true })
  if ((used._sum.size || 0) + bytes.length > 64 * 1024 * 1024 || used._count >= 200)
    throw new BrandKitError('INVALID_BRAND_UPLOAD', 'Store media limit reached.', 413)
  await tx.storeDesignAsset.create({
    data: { ...key, id, kind, mime, bytes, size: bytes.length },
    select: { id: true },
  })
  return designAssetPath + id
}
