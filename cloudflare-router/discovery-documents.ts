import { CURATED_BRAND_SLUGS } from '../src/config/brand-try-on-content'
import { businessDocuments } from './business-public-documents'
import { coreLandingPaths } from './core-landing-paths'
import { COMBINATION_SEARCH_PAGE_SLUGS } from '../src/config/search-combination-pages'
import { FACE_SHAPE_SLUGS } from '../src/config/face-shape-content'
import {
  isPublicHtmlOffloadPath,
  PUBLIC_HTML_OFFLOAD_ROUTES,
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

// Only published force-static translations. All additions must pass the
// producer and Worker checks before an entry may be stored.
const localizedArticles = [
  'acetate-vs-plastic-eyeglass-frames-guide',
  'best-ai-virtual-glasses-tryon-tools-2025',
  'browline-clubmaster-glasses-complete-guide',
  'celebrity-glasses-style-guide-2025',
  'find-perfect-glasses-online-guide',
  'oliver-peoples-finley-vintage-review',
  'prescription-glasses-online-shopping-guide-2025',
  'prescription-glasses-virtual-tryon-guide',
  'tom-ford-luxury-eyewear-guide-2025',
  'virtual-try-on-reduce-eyewear-returns',
] as const

// Curated brands and these three hubs are published in English only.
// Unpublished translations and database-backed brand slugs stay on Next.
export const englishOnlyHubs = new Set([
  '/en/face-shapes', '/en/hairstyles-for-face-shape', '/en/face-shape-measurement',
  ...CURATED_BRAND_SLUGS.map(slug => '/en/brand/' + slug),
])

const translatedHubs = [
  'glasses-guide', 'sunglasses-for-face-shape', 'what-glasses-suit-my-face',
  'ai-glasses-advisor', 'virtual-glasses-try-on', 'compare-glasses-frames',
  'faq', 'blog/how-to-choose-glasses-for-your-face',
] as const

// These application routes have an anonymous static landing and a client-side
// session gate. Only the two exact, localized build outputs are eligible.
function tryOnPaths(locales: readonly string[]) {
  return locales.flatMap(locale => [
    `/${locale}/try-on/glasses`, `/${locale}/try-on/glasses/compare`,
  ])
}

function additionalDocuments(locales: readonly string[]) {
  return [
    ...locales.flatMap(locale => [
      ...localizedArticles.map(slug => '/' + locale + '/blog/' + slug),
      ...['what-is-my-face-shape', 'glasses-for-face-shape', 'find-glasses-for-my-face', 'try-glasses-on-photo']
        .map(slug => '/' + locale + '/' + slug),
      ...(locale === 'en' ? [] : ['/' + locale + '/face-shape-detector']),
    ]),
    ...(locales.includes('en') ? ['/en/blog/rayban-glasses-virtual-tryon-guide', ...englishOnlyHubs] : []),
    ...locales.flatMap(locale => translatedHubs.map(slug => '/' + locale + '/' + slug)),
    ...coreLandingPaths(locales),
    ...tryOnPaths(locales),
    ...(locales.includes('en') ? businessDocuments : []),
  ]
}

// Exact editorial paths, never a wildcard over blog tags, drafts or untranslated articles.
export function editorialPaths(locales: readonly string[]): string[] {
  return [
    ...locales.flatMap(locale => [
      `/${locale}/blog`,
      `/${locale}/blog/eyewear-trends-2026-glasses-sunglasses`,
      ...(locale === 'en' ? [] : [`/${locale}/blog/ai-face-analysis-for-glasses-guide`]),
    ]),
    ...additionalDocuments(locales).filter(path => !isPublicHtmlOffloadPath(path)),
    ...(locales.includes('en') ? FACE_SHAPE_SLUGS.flatMap(shape => [
      `/en/face-shapes/${shape}`, `/en/hairstyles-for/${shape}-face`,
    ]) : []),
  ]
}

export const DISCOVERY_LOCALES = ['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'] as const
export const tryOnDocuments: ReadonlySet<string> = new Set(tryOnPaths(DISCOVERY_LOCALES))
// Preserve the existing seven English routes' safe origin fallback for
// release warm-up. All newly routed pages require a verified static object.
const snapshotOnly = new Set(additionalDocuments(DISCOVERY_LOCALES).filter(path => !isPublicHtmlOffloadPath(path)))
const editorial = new Set([
  ...editorialPaths(DISCOVERY_LOCALES),
  ...PUBLIC_HTML_OFFLOAD_ROUTES.map(route => route.path),
])

// The build and the Worker share a finite set, independent of the request URL.
export const snapshotPaths = new Set([
  ...editorial,
  ...DISCOVERY_LOCALES.flatMap(locale => [
    ...Array.from(guideSlugs, slug => '/' + locale + '/glasses-guide/' + slug),
    ...Array.from(styleSlugs, slug => '/' + locale + '/style/' + slug),
    ...Array.from(styleSlugs, slug => '/' + locale + '/sunglasses-for/' + slug),
  ]),
])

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
  const guide = kind === 'html' && pathname?.includes('/glasses-guide/') &&
    discoveryKind(pathname, DISCOVERY_LOCALES) === 'html'
  const snapshot = kind === 'html' && pathname && snapshotPaths.has(pathname)
  const release = (kind === 'xml' || snapshot) && version?.id ? version : undefined
  const longRetention = kind === 'xml' || guide
  const settled = release && Date.now() - Date.parse(release.timestamp) >= (longRetention ? 3600_000 : 300_000)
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
    storageTtlSeconds: settled && longRetention ? 21600 : 3600,
    // Newly routed documents may only store the validated static object.
    isCacheable: response => safeResponse(response, kind) &&
      (!pathname || !snapshotOnly.has(pathname) || response.headers.get('x-visutry-html-source') === 'next-static'),
  }
}

// Log a bounded category, never query values, headers or visitor identifiers.
export function documentBypassReason(request: Request) {
  if (!['GET', 'HEAD'].includes(request.method)) return 'method'
  if (hasRscOrPrefetchSignal(request) || request.headers.has('next-router-segment-prefetch')) return 'flight-or-prefetch'
  if (hasPreviewOrPersonalizationSignal(request) || request.headers.has('authorization')) return 'personalized'
  if (request.headers.has('cookie')) return 'cookie'
  if (new URL(request.url).search) return 'query'
  if (['if-match', 'if-none-match', 'if-modified-since', 'if-unmodified-since', 'if-range', 'range']
    .some(name => request.headers.has(name))) return 'partial-or-conditional'
  return 'other'
}
