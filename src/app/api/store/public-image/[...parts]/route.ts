import { merchantImageFallback, parseMerchantImage } from '@/modules/store/application/public-image-contract'

// Also works during staggered Next/Worker rollouts and when the Worker fails open.
export const dynamic = 'force-dynamic'

export function GET(request: Request) {
  return merchantImageFallback(parseMerchantImage(new URL(request.url)))
}
