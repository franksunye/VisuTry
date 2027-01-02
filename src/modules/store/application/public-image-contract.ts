import { publicCampaignEdgePath, publicStoreEdgePath, storeCampaignEdgeRoute } from './public-edge-contract'

export const merchantImagePrefix = '/api/store/public-image'
// Match next.config.js. No user-provided quality, formats, dimensions or arbitrary upstream targets.
const widths = new Set([64, 96, 128, 256, 384, 640, 828, 1080, 1200, 1920, 2048])
const shopify = /^https:\/\/cdn\.shopify\.com\/s\/files\/\d{1,6}(?:\/\d{1,12}){1,5}\/(?:files|products)\/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)(?:\?v=\d{1,16})?$/i
const catalog = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/merchant-catalog\/([a-zA-Z0-9_-]{1,120})\/product\/(?:\d{4}-\d{2}-\d{2}\/)?[a-f0-9]{32}\.(?:jpg|png|webp)$/
const brand = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/merchant-brand\/([a-zA-Z0-9_-]{1,120})\/(?:logo|hero\/([a-zA-Z0-9_-]{1,120}))\/[a-f0-9]{32}\.(?:jpg|png|webp)$/

function allowedSource(src: string) {
  return src.length <= 1024 && !/\s/.test(src) && (shopify.test(src) || catalog.test(src) || brand.test(src))
}

export function imageForPublishedSlot(
  src: string | null | undefined,
  slot: 'product' | 'hero' | 'logo',
  merchantId: string,
  experienceId: string,
) {
  if (!src || !allowedSource(src)) return false
  if (shopify.test(src)) return true
  if (slot === 'product') return catalog.exec(src)?.[1] === merchantId
  const match = brand.exec(src)
  return Boolean(match && match[1] === merchantId && match[2] === (slot === 'hero' ? experienceId : undefined))
}

export function merchantImagePath(page: string, src: string, width: number) {
  return merchantImagePrefix + page + '/' + width + '?url=' + encodeURIComponent(src)
}

export function parseMerchantImage(url: URL) {
  const boundary = url.pathname.lastIndexOf('/')
  const page = url.pathname.slice(merchantImagePrefix.length, boundary)
  const route = storeCampaignEdgeRoute(page)
  if (!route || page !== (route.surface === 'STORE' ? publicStoreEdgePath(route.merchantSlug)
    : publicCampaignEdgePath(route.merchantSlug, route.experienceSlug))) return null
  const width = Number(url.pathname.slice(boundary + 1))
  const src = url.searchParams.get('url')
  if (!src || !widths.has(width) || !allowedSource(src) ||
      url.pathname + url.search !== merchantImagePath(page, src, width)) return null
  return { page, src, next: '/_next/image?url=' + encodeURIComponent(src) + '&w=' + width + '&q=75' }
}

/** Fail open only to Next's existing on-site image optimizer. Never redirect to the supplier. */
export function merchantImageFallback(parsed: ReturnType<typeof parseMerchantImage>): Response {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  if (parsed) headers.set('Location', parsed.next)
  return new Response(null, { status: parsed ? 307 : 404, headers })
}
