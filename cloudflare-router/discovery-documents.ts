import { COMBINATION_SEARCH_PAGE_SLUGS } from '../src/config/search-combination-pages'
import { FACE_SHAPE_SLUGS } from '../src/config/face-shape-content'
import {
  hasPreviewOrPersonalizationSignal,
  hasRscOrPrefetchSignal,
  isCacheablePublicHtmlResponse,
  publicHtmlOffloadCacheKey,
  type PublicHtmlOffloadPolicy,
} from './public-html-offload'

export const DISCOVERY_TAG = 'visutry-public-discovery-v1'
export const STATIC_MAPS = ['/sitemap.xml', '/sitemaps/core.xml', '/sitemaps/blog.xml'] as const
export const DISCOVERY_FAMILIES = ['glasses-guide', 'style', 'sunglasses-for'] as const
const guideSlugs = new Set<string>(COMBINATION_SEARCH_PAGE_SLUGS)
const styleSlugs = new Set<string>(FACE_SHAPE_SLUGS.map(shape => shape + '-face'))

// Exact editorial paths, never a wildcard over blog tags, drafts or untranslated
// articles. The original English advisor article retains its exact-URL purge.
export function editorialPaths(locales: readonly string[]): string[] {
  return [
    ...locales.flatMap(locale => [
      `/${locale}/blog`,
      `/${locale}/blog/eyewear-trends-2026-glasses-sunglasses`,
      ...(locale === 'en' ? [] : [`/${locale}/blog/ai-face-analysis-for-glasses-guide`]),
    ]),
    ...(locales.includes('en') ? FACE_SHAPE_SLUGS.flatMap(shape => [
      `/en/face-shapes/${shape}`, `/en/hairstyles-for/${shape}-face`,
    ]) : []),
  ]
}

export const DISCOVERY_LOCALES = ['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'] as const
const editorial = new Set(editorialPaths(DISCOVERY_LOCALES))

// Only canonical build-time entries. Never cache an arbitrary path caught by a Worker wildcard.
export function discoveryKind(path: string, locales: readonly string[]): 'html' | 'xml' | null {
  if (STATIC_MAPS.some(map => map === path)) return 'xml'
  const parts = path.split('/')
  if (editorial.has(path) && locales.includes(parts[1])) return 'html'
  if (parts.length !== 4 || parts[0] || !locales.includes(parts[1])) return null
  if (parts[2] === 'glasses-guide' && guideSlugs.has(parts[3])) return 'html'
  if ((parts[2] === 'style' || parts[2] === 'sunglasses-for') && styleSlugs.has(parts[3])) return 'html'
  return null
}

export function canShareDocument(request: Request, kind: 'html' | 'xml'): boolean {
  const url = new URL(request.url)
  if (url.origin !== 'https://www.visutry.com' || url.search) return false
  if (!['GET', 'HEAD'].includes(request.method)) return false
  if (hasRscOrPrefetchSignal(request) || hasPreviewOrPersonalizationSignal(request)) return false
  if (['cookie', 'authorization', 'range', 'if-range', 'if-match', 'if-none-match',
    'if-modified-since', 'if-unmodified-since', 'next-action', 'next-url',
    'next-router-segment-prefetch', 'x-middleware-invoke', 'x-nextjs-data', 'x-matched-path',
  ].some(name => request.headers.get(name) != null)) return false
  const destination = request.headers.get('sec-fetch-dest')
  if (destination && destination !== 'document') return false
  const accept = request.headers.get('accept')?.toLowerCase()
  return !accept || accept.includes('*/*') || (kind === 'html'
    ? accept.includes('text/html')
    : accept.includes('application/xml') || accept.includes('text/xml'))
}

function safeResponse(response: Response, kind: 'html' | 'xml'): boolean {
  const headers = response.headers
  if (response.status !== 200 || headers.has('set-cookie') || headers.has('location') ||
      headers.has('content-range') || headers.has('x-robots-tag') && /noindex/i.test(headers.get('x-robots-tag')!)) return false
  const mime = headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (kind === 'xml' ? mime !== 'application/xml' && mime !== 'text/xml' :
    mime !== 'text/html' || !isCacheablePublicHtmlResponse(response)) return false
  for (const name of ['cache-control', 'cdn-cache-control', 'cloudflare-cdn-cache-control', 'vercel-cdn-cache-control']) {
    if (/\b(private|no-store|no-cache)\b/i.test(headers.get(name) || '')) return false
  }
  const vary = (headers.get('vary') || '').toLowerCase().split(',').map(field => field.trim())
  return vary.every(field => ['', 'accept-encoding', 'rsc', 'next-router-state-tree',
    'next-router-prefetch', 'next-router-segment-prefetch', 'next-url'].includes(field))
}

export function discoveryPolicy(
  kind: 'html' | 'xml', version?: { id: string; timestamp: string },
  pathname?: string,
): PublicHtmlOffloadPolicy {
  // A Worker can precede the matching Next deployment. Never reuse the
  // initial fills in the stable namespace. Only generated guides join XML.
  const guide = kind === 'html' && pathname && pathname.split('/')[2] === 'glasses-guide' &&
    discoveryKind(pathname, DISCOVERY_LOCALES) === 'html'
  const blog = kind === 'html' && pathname && editorial.has(pathname) &&
    /\/blog(?:\/eyewear-trends-2026-glasses-sunglasses)?$/.test(pathname)
  const release = (kind === 'xml' || guide || blog) && version?.id ? version : undefined
  const settled = release && Date.now() - Date.parse(release.timestamp) >= (blog ? 300_000 : 3600_000)
  return {
    isEligible: request => canShareDocument(request, kind),
    cacheKey: request => {
      const key = publicHtmlOffloadCacheKey(request)
      if (!release) return key
      const url = new URL(key.url)
      url.searchParams.set('worker', release.id + (settled ? '-stable' : '-initial'))
      return new Request(url)
    },
    cacheTag: () => DISCOVERY_TAG,
    ttlSeconds: 3600,
    storageTtlSeconds: settled && !blog ? 21600 : 3600,
    isCacheable: response => safeResponse(response, kind),
  }
}
