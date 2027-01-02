import { NextRequest, NextResponse } from 'next/server'
import { getPublicMerchantProfile } from '@/modules/store/application/get-public-merchant'
import { createPublicStoreReadRuntime } from '@/modules/store/application/public-read-runtime'
import { storeErrorResponse } from '@/modules/store/application/http-error'
import { PUBLIC_MERCHANT_CACHE_CONTROL } from '@/lib/public-http-cache'
import {
  MERCHANT_CATALOG_FILL, MERCHANT_CATALOG_KEY, MERCHANT_CATALOG_TTL_SECONDS, MERCHANT_CATALOG_UNTIL, publicCatalogVariant,
} from '@/modules/store/application/public-catalog-contract'

export const dynamic = 'force-dynamic'

export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } },
) {
  try {
    const observedAt = Date.now()
    const runtime = createPublicStoreReadRuntime()
    const experienceSlug = request.nextUrl.searchParams.get('experienceSlug')
    const profile = await getPublicMerchantProfile({
      merchants: runtime.merchants,
      frames: runtime.frames,
      experiences: runtime.experiences,
      slug: params.slug,
      experienceSlug,
      includeCatalogFrames: request.nextUrl.searchParams.get('includeCatalogFrames') === '1',
    })

    const headers = new Headers({ 'Cache-Control': PUBLIC_MERCHANT_CACHE_CONTROL })
    const variant = publicCatalogVariant(params.slug, request.nextUrl.searchParams)
    if (variant && request.headers.get(MERCHANT_CATALOG_FILL) === '1' &&
      !request.headers.has('cookie') && !request.headers.has('authorization') &&
      profile.status === 'ACTIVE' && profile.slug === variant.slug &&
      Array.isArray(profile.catalogFrames) === variant.full &&
      (variant.campaign
        ? profile.experience?.type === 'CAMPAIGN' && profile.experience.slug === variant.campaign
        : profile.experience?.type === 'STORE')) {
      // Only fresh public data may populate the Worker. Do not stack the
      // Vercel CDN's normal five-minute cache on top of the edge TTL.
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate')
      headers.set(MERCHANT_CATALOG_KEY, variant.key)
      headers.set(MERCHANT_CATALOG_UNTIL, String(observedAt + MERCHANT_CATALOG_TTL_SECONDS * 1000))
    }
    return NextResponse.json({
      success: true,
      data: profile,
    }, {
      headers,
    })
  } catch (error) {
    return storeErrorResponse(error)
  }
}
