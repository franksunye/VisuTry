import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth-runtime'
import { prisma } from '@/lib/prisma'
import {
  requireMerchantMembership,
  MerchantAccessError,
} from '@/modules/merchant/application/merchant-access'
import { BrandKitError, inspectBrandImage } from '@/modules/merchant/domain/merchant-brand-kit'
import { stageDesignAsset } from '@/modules/merchant/application/design-assets'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(
  request: NextRequest,
  { params }: { params: { merchantId: string; experienceId: string } },
) {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response
  const { merchantId, experienceId } = params
  const kind = request.nextUrl.searchParams.get('kind')
  const type = request.headers.get('content-type') || ''
  const fail = (status: number, message: string) => NextResponse.json({ success: false, message }, { status })
  if (
    request.headers.get('x-design-upload') !== '1' ||
    !request.body ||
    !['image/png', 'image/webp', 'image/jpeg'].includes(type) ||
    (kind !== 'logo' && kind !== 'hero')
  )
    return fail(400, 'Choose a PNG, WebP or JPG image.')
  try {
    await requireMerchantMembership({ userId: auth.userId, merchantId, roles: ['OWNER'] })
    const reader = request.body.getReader()
    let size = 0
    const chunks: Uint8Array[] = []
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > 4194304) {
        await reader.cancel()
        return fail(413, 'Use an image under 4 MB.')
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(Buffer.concat(chunks))
    const { mime } = inspectBrandImage(bytes, type, kind)
    const data = await prisma.$transaction((tx) =>
      stageDesignAsset(tx, {
        merchantId,
        experienceId,
        kind,
        mime,
        bytes,
        userId: auth.userId,
        id: randomUUID(),
      }),
    )
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    if (e instanceof MerchantAccessError) return fail(404, 'Store not found.')
    if (e instanceof BrandKitError)
      return fail(
        e.httpStatus,
        kind === 'hero'
          ? 'Use a landscape image at least 640 px wide, with a ratio of 1.25 to 3.5.'
          : 'Use a logo at least 64 px tall and wide, with a ratio of 0.25 to 5.',
      )
    return fail(503, 'Upload failed. Try again.')
  }
}
