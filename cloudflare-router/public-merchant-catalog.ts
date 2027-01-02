import {
  MERCHANT_CATALOG_FILL, MERCHANT_CATALOG_KEY, MERCHANT_CATALOG_PREFIX,
  MERCHANT_CATALOG_TTL_SECONDS, MERCHANT_CATALOG_UNTIL, publicCatalogVariant,
} from '../src/modules/store/application/public-catalog-contract'
import { publicCampaignEdgeCacheTag, publicStoreEdgeCacheTag } from '../src/modules/store/application/public-edge-contract'
import { getPublicHtmlOffloadCache, hasPreviewOrPersonalizationSignal, hasRscOrPrefetchSignal } from './public-html-offload'

export function publicCatalogRequest(request: Request) {
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== 'https://www.visutry.com' ||
    !url.pathname.startsWith(MERCHANT_CATALOG_PREFIX)) return null
  const headers = request.headers
  if (['authorization', 'cookie', 'range', 'if-match', 'if-none-match', 'if-modified-since', 'if-unmodified-since',
    'x-api-key', MERCHANT_CATALOG_FILL].some(name => headers.get(name) != null) ||
    hasRscOrPrefetchSignal(request) || hasPreviewOrPersonalizationSignal(request) ||
    /no-cache|no-store|max-age\s*=\s*0/i.test(headers.get('cache-control') || '') ||
    /no-cache/i.test(headers.get('pragma') || '')) return null
  return publicCatalogVariant(url.pathname.slice(MERCHANT_CATALOG_PREFIX.length), url.searchParams)
}

type Variant = NonNullable<ReturnType<typeof publicCatalogVariant>>

// Check both origin and cache responses, including the original absolute
// deadline. A delayed cache write or an intermediary hit cannot restart it.
function remainingSeconds(response: Response, variant: Variant) {
  const h = response.headers
  if (response.status !== 200 || h.get(MERCHANT_CATALOG_KEY) !== variant.key ||
    !/^application\/json(?:;|$)/i.test(h.get('content-type') || '') ||
    h.has('set-cookie') || h.has('location') || h.has('content-range') ||
    !/\bpublic\b/i.test(h.get('cache-control') || '') ||
    ['cache-control', 'cdn-cache-control', 'cloudflare-cdn-cache-control', 'vercel-cdn-cache-control']
      .some(name => /private|no-cache|no-store/i.test(h.get(name) || '')) ||
    /\*|cookie|authorization/i.test(h.get('vary') || '') ||
    /stale/i.test(h.get('x-vercel-cache') || '')) return 0
  const remaining = Number(h.get(MERCHANT_CATALOG_UNTIL)) - Date.now()
  if (!Number.isFinite(remaining) || remaining < 1000 || remaining > (MERCHANT_CATALOG_TTL_SECONDS + 5) * 1000) return 0
  return Math.min(MERCHANT_CATALOG_TTL_SECONDS, Math.floor(remaining / 1000))
}

function deliver(response: Response, status: 'HIT' | 'MISS' | 'BYPASS') {
  const headers = new Headers(response.headers)
  for (const key of [MERCHANT_CATALOG_KEY, MERCHANT_CATALOG_UNTIL, 'cache-tag']) headers.delete(key)
  headers.set('x-visutry-catalog-cache', status)
  if (status !== 'BYPASS') headers.set('cache-control', 'public, max-age=0, must-revalidate')
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

export async function publicMerchantCatalog(
  request: Request, fetchOrigin: (source: Request) => Promise<Response>, waitUntil: (work: Promise<void>) => void,
) {
  const variant = publicCatalogRequest(request)
  const cache = getPublicHtmlOffloadCache()
  if (!variant || !cache) return deliver(await fetchOrigin(request), 'BYPASS')
  const canonical = new URL(variant.path, request.url)
  const key = new Request(canonical)
  try {
    const cached = await cache.match(key)
    if (cached && remainingSeconds(cached, variant)) return deliver(cached, 'HIT')
  } catch {
    return deliver(await fetchOrigin(request), 'BYPASS')
  }

  // Send only the canonical public request. Never forward visitor or routing
  // headers into a shared fill. Older deployments lack the opt-in and bypass.
  const response = await fetchOrigin(new Request(canonical, {
    headers: { accept: 'application/json', [MERCHANT_CATALOG_FILL]: '1', 'cache-control': 'no-cache' },
  }))
  const ttl = remainingSeconds(response, variant)
  if (!ttl) return deliver(response, 'BYPASS')

  // Every campaign variant also uses the Store tag so merchant suspension
  // and catalog-wide writes purge all variants in one existing purge call.
  const tags = [publicStoreEdgeCacheTag(variant.slug), publicCampaignEdgeCacheTag(variant.slug, variant.campaign)]
  const stored = response.clone()
  const headers = new Headers(stored.headers)
  for (const key of ['cdn-cache-control', 'cloudflare-cdn-cache-control', 'vercel-cdn-cache-control']) headers.delete(key)
  headers.set('cache-tag', tags.filter(Boolean).join(','))
  headers.set('cache-control', `public, s-maxage=${ttl}, max-age=0, must-revalidate`)
  const put = async () => cache.put(key, new Response(stored.body, { headers }))
  waitUntil(put().catch(() => undefined))
  return deliver(response, 'MISS')
}
