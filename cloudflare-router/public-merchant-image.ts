import { readMerchantDerivative, type MerchantImageEnv } from './merchant-image-r2'
import { merchantImageFallback, merchantImagePrefix, parseMerchantImage } from '../src/modules/store/application/public-image-contract'
import { publicStoreEdgePath } from '../src/modules/store/application/public-edge-contract'
import { getPublicHtmlOffloadCache, isCacheablePublicHtmlResponse } from './public-html-offload'
import { storeCampaignPublicHtmlCacheTag, storeCampaignPublicHtmlCacheKey, storeCampaignPublicHtmlRoute } from './store-campaign-public-html'

// The optimizer negotiates its output. Preserve the complete Accept header, but
// avoid unbounded key cardinality or untrusted request metadata in shared cache.
const imageAccepts = new Set([
  'image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
  'image/avif,image/webp,image/jxl,image/heic,image/heif,image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.5',
  'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
  'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
  'image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.5',
  'image/avif,image/webp,image/*,*/*;q=0.8',
  'image/webp,image/apng,image/*,*/*;q=0.8',
  'image/webp,image/*,*/*;q=0.8',
  'image/avif,image/webp', 'image/avif', 'image/webp', 'image/*', '*/*',
])

function raster(response: Response) {
  const headers = response.headers
  return response.status === 200 && !headers.has('set-cookie') && !headers.has('location') &&
    !headers.has('content-range') && !headers.has('content-encoding') &&
    /^image\/(?:avif|webp|jpeg|png)$/i.test(headers.get('content-type') || '') &&
    /^public\b/i.test(headers.get('cache-control') || '') &&
    !/private|no-store|no-cache/i.test(headers.get('cache-control') || '') &&
    (headers.get('vary') || '').split(',').every(v => ['', 'accept', 'accept-encoding'].includes(v.trim().toLowerCase()))
}

function render(image: Response, status: 'HIT' | 'MISS' | 'R2') {
  return new Response(image.body, { headers: {
    'Content-Type': image.headers.get('content-type')!,
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, max-age=300, must-revalidate',
    'Vary': 'Accept',
    'X-Visutry-Merchant-Image': status,
  } })
}

export async function publicMerchantImage(
  request: Request,
  env: MerchantImageEnv & { ROUTER_ENV?: string; VERCEL_ORIGIN: string },
  ctx: { waitUntil(promise: Promise<unknown>): void },
): Promise<Response | null> {
  const url = new URL(request.url)
  if (env.ROUTER_ENV !== 'production' || url.origin !== 'https://www.visutry.com') return null
  const parsed = parseMerchantImage(url)
  if (!parsed || request.method !== 'GET' && request.method !== 'HEAD') return merchantImageFallback(null)
  const fallback = () => merchantImageFallback(parsed)
  const cache = getPublicHtmlOffloadCache()
  const accept = request.headers.get('accept') || '*/*'
  if (!cache || request.method !== 'GET' || !imageAccepts.has(accept) || request.headers.has('authorization') ||
      request.headers.has('range') || request.headers.has('rsc') || request.headers.has('next-router-prefetch')) return fallback()
  try {
    // A published Store/Campaign is the sole source of admission. Read it even
    // on HIT so purge, replacement, archive and eviction also revoke the entry.
    const page = new Request(url.origin + parsed.page)
    const tag = storeCampaignPublicHtmlCacheTag(page)
    const doc = await cache.match(storeCampaignPublicHtmlCacheKey(page))
    if (!tag || !doc || !isCacheablePublicHtmlResponse(doc) ||
        !(await doc.text()).includes(' data-store-media="' + encodeURIComponent(parsed.src) + '"')) return fallback()

    // A private cache key, never accepted by parseMerchantImage. Cookies and
    // other visitor headers are neither used as inputs nor sent upstream.
    const key = new Request(url.href + '&format=' + encodeURIComponent(accept))
    const cached = await cache.match(key)
    if (cached && raster(cached)) return render(cached, 'HIT')
    // R2 stores only versioned optimizer bytes. Use the existing Store identity
    // for the same merchant's campaigns, retaining source, width and full Accept.
    // Never use this alias for publication proof, edge entries or purge tags.
    const route = storeCampaignPublicHtmlRoute(parsed.page)
    const store = route?.surface === 'CAMPAIGN' && publicStoreEdgePath(route.merchantSlug)
    const derivativeKey = store
      ? new Request(key.url.replace(merchantImagePrefix + parsed.page + '/', merchantImagePrefix + store + '/'))
      : key
    const derivative = await readMerchantDerivative(env.MERCHANT_IMAGE_CACHE, derivativeKey, parsed.src)
    const image = derivative.image ?? await fetch(new Request(new URL(parsed.next, env.VERCEL_ORIGIN), {
      redirect: 'manual', headers: { accept },
    }))
    if (!raster(image)) return fallback()
    if (derivative.save) ctx.waitUntil(derivative.save(image).catch(() => undefined))
    const stored = new Response(image.clone().body, { headers: {
      'Cache-Control': 'public, max-age=300',
      'Cache-Tag': tag,
      'Content-Type': image.headers.get('content-type')!,
    } })
    ctx.waitUntil(cache.put(key, stored).catch(() => undefined))
    return render(image, derivative.image ? 'R2' : 'MISS')
  } catch {
    return fallback()
  }
}
