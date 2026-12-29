import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/api-auth-runtime'
import { prisma } from '@/lib/prisma'
import { designAssetId, designAssetPath } from '@/modules/merchant/domain/store-design'
import { requireMerchantMembership } from '@/modules/merchant/application/merchant-access'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(_request: NextRequest, { params }: { params: { assetId: string } }) {
  const missing = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  const id = designAssetId(designAssetPath + params.assetId)
  if (!id) return missing()
  const asset = await prisma.storeDesignAsset.findUnique({
    where: { id },
    select: {
      merchantId: true,
      publishedAt: true,
      experience: { select: { type: true, status: true, merchant: { select: { status: true } } } },
    },
  })
  if (!asset || asset.experience.type !== 'STORE' || asset.experience.merchant.status !== 'ACTIVE')
    return missing()
  const visible = !!asset.publishedAt && asset.experience.status === 'ACTIVE'
  if (!visible) {
    const auth = await requireAuth()
    if (!auth.ok) return missing()
    try {
      await requireMerchantMembership({
        userId: auth.userId,
        merchantId: asset.merchantId,
        roles: ['OWNER', 'ADMIN'],
      })
    } catch {
      return missing()
    }
  }
  const row = await prisma.storeDesignAsset.findUnique({ where: { id }, select: { mime: true, bytes: true } })
  if (!row) return missing()
  return new Response(new Uint8Array(row.bytes), {
    headers: {
      'Content-Type': row.mime,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
