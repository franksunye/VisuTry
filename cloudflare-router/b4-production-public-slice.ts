/**
 * B4.2 first production public slice — proposed classifier.
 *
 * The production app-host-worker.ts uses classifyB4ProductionPublicSlice().
 * Live B3.2 classify() in worker.ts remains for regression tests.
 * The explicit public HTML allowlist is the only Next HTML exception.
 *
 * Free-plan quota model (corrected):
 * - Static Assets are free only when served without invoking the Worker.
 * - Keep wrangler assets.run_worker_first = false (the default).
 * - Workers Caching still counts as Worker requests and can bill otherwise-free assets.
 * - Next.js force-static HTML is OpenNext Worker output, not a Static Asset file.
 */

import { publicCatalogRequest } from './public-merchant-catalog'
import { DISCOVERY_LOCALES, canShareDocument, discoveryKind, STATIC_MAPS } from './discovery-documents'
import {
  isPublicHtmlOffloadEligible,
  isPublicHtmlOffloadPath,
  PUBLIC_HTML_OFFLOAD_CACHE_CLASS,
} from './public-html-offload'
import {
  isStoreCampaignPublicHtmlEligible,
  isStoreCampaignPublicHtmlPath,
} from './store-campaign-public-html'

export type B4Backend = 'cloudflare' | 'vercel'
export type B4RouteClass = 'cf-ready' | 'public-html-offload' | 'vercel-required' | 'unknown-fallback'

/**
 * VisuTry production Next frontend owner.
 *
 * Vercel is the canonical producer of Next HTML, RSC/Flight, the Next client
 * artifact graph, and `/_next/static/*`. A small exact reviewed anonymous HTML
 * allowlist may be cached by the Worker after Vercel produces it. The `/_next/static`
 * shared namespace must have exactly one producer; a second (CLOUDFLARE_BUILD=1 +
 * OpenNext) graph caused the 2026-08-19 production ChunkLoadError incident.
 * Cloudflare must NOT serve any other production Next HTML/RSC/client asset.
 * The approved Store/Campaign exception is only a cache of final HTML already
 * produced by Vercel; it is not a second Next producer.
 * Only a future migration of the ENTIRE Next frontend (including /_next/static)
 * as one self-consistent build/runtime may change this.
 */
export const B4_NEXT_FRONTEND_OWNER = 'vercel' as const
export type B4CutoverClass = 'first' | 'later' | 'vercel'
export type B4InvocationMode = 'static-asset' | 'worker' | 'vercel'
export type B4CacheClass =
  | 'hashed-immutable'
  | 'deploy-public-asset'
  | 'control-files'
  | 'deploy-static-html'
  | 'static-sitemap'
  | 'locale-less-redirect'
  | 'root-locale-detect'
  | 'public-catalog-api'
  | 'public-merchant-api'
  | typeof PUBLIC_HTML_OFFLOAD_CACHE_CLASS
  | 'health'
  | 'none'

export interface B4RouteDecision {
  backend: B4Backend
  routeClass: B4RouteClass
  cutoverClass: B4CutoverClass
  cacheClass: B4CacheClass
  invocation: B4InvocationMode
  countsAgainstWorkerQuota: boolean
  auth: 'none'
  methods: 'GET,HEAD'
}

export interface B4ManifestRow {
  route: string
  methods: string
  backend: B4Backend
  cachePolicy: B4CacheClass
  invocation: B4InvocationMode
  auth: 'none' | 'session' | 'bearer'
  reason: string
  rollbackClass: 'public-cdn' | 'origin-fallback' | 'keep-vercel'
  cutoverClass: B4CutoverClass
}

export const B4_LOCALES = DISCOVERY_LOCALES
const locales = B4_LOCALES

export const B4_LOCALE_LESS_MARKETING_EXACT = [
  '/face-analysis',
  '/face-shape-detector',
  '/glasses-for-face-shape',
  '/sunglasses-for-face-shape',
  '/try-on',
  '/try-on/glasses',
  '/try-on/glasses/compare',
  '/what-is-my-face-shape',
  '/what-glasses-suit-my-face',
  '/find-glasses-for-my-face',
  '/virtual-glasses-try-on',
  '/try-glasses-on-photo',
  '/compare-glasses-frames',
  '/ai-glasses-advisor',
  '/glasses-guide',
  '/blog',
  '/pricing',
  '/store',
  '/business',
  '/privacy',
  '/terms',
  '/refund',
  '/faq',
  '/face-shape-measurement',
  '/face-shapes',
  '/hairstyles-for-face-shape',
] as const
const localeLessMarketingExact = B4_LOCALE_LESS_MARKETING_EXACT

export const B4_LOCALIZED_EXACT_PAGES = [
  '/store',
  '/blog',
  '/face-shape-detector',
  '/face-analysis',
  '/glasses-for-face-shape',
  '/sunglasses-for-face-shape',
  '/try-on',
  '/try-on/glasses',
  '/try-on/glasses/compare',
  '/what-is-my-face-shape',
  '/what-glasses-suit-my-face',
  '/find-glasses-for-my-face',
  '/virtual-glasses-try-on',
  '/try-glasses-on-photo',
  '/compare-glasses-frames',
  '/ai-glasses-advisor',
  '/glasses-guide',
  '/pricing',
  '/business',
  '/privacy',
  '/terms',
  '/refund',
  '/faq',
  '/face-shape-measurement',
  '/face-shapes',
  '/hairstyles-for-face-shape',
] as const
const localizedExactPages = B4_LOCALIZED_EXACT_PAGES

export const B4_LOCALIZED_PREFIXES = [
  '/blog/',
  '/brand/',
  '/glasses-guide/',
  '/face-shapes/',
  '/style/',
  '/sunglasses-for/',
  '/hairstyles-for/',
  '/try-on/',
] as const
const localizedPrefixes = B4_LOCALIZED_PREFIXES

export const B4_HASHED_IMMUTABLE_PREFIXES = ['/_next/static/'] as const
const hashedImmutablePrefixes = B4_HASHED_IMMUTABLE_PREFIXES

export const B4_DEPLOY_PUBLIC_ASSET_PREFIXES = [
  '/blog-covers/',
  '/assets/',
  '/images/',
  '/home/',
  '/experience-heroes/',
  '/public-media/',
] as const
const deployPublicAssetPrefixes = B4_DEPLOY_PUBLIC_ASSET_PREFIXES

export const B4_DEPLOY_PUBLIC_ASSET_EXACT = ['/favicon.ico'] as const
const deployPublicAssetExact = B4_DEPLOY_PUBLIC_ASSET_EXACT

export const B4_CONTROL_FILES_EXACT = ['/robots.txt', '/llms.txt'] as const
const controlFilesExact = B4_CONTROL_FILES_EXACT

export const B4_STATIC_SITEMAP_EXACT = STATIC_MAPS
const staticSitemapExact = B4_STATIC_SITEMAP_EXACT

export const B4_FIRST_SLICE_APIS = [
  '/api/health',
  '/api/glasses/brands',
  '/api/glasses/categories',
  '/api/glasses/face-shapes',
] as const

const vercelRequiredPrefixes = [
  '/api/admin/',
  '/api/agent/v1/merchant',
  '/api/cron/',
  '/api/face-analysis/submit',
  '/api/mcp/oauth/',
  '/api/payment/',
  '/api/store/sessions',
  '/api/try-on/',
  '/api/upload',
  '/_next/image',
  '/api/auth',
  '/api/merchant/',
  '/api/mcp',
] as const

export const B4_CACHE_POLICIES: Record<B4CacheClass, {
  browserCacheControl: string
  cloudflareTtl: string
  cacheKey: string
  queryString: string
  cookieBypass: string
  authorizationBypass: string
  stale: string
  purge: string
  negativeCache: string
}> = {
  'hashed-immutable': {
    browserCacheControl: 'public, max-age=31536000, immutable',
    cloudflareTtl: 'Static Assets automatic edge cache; hashed filename is the invalidation',
    cacheKey: 'scheme + host + path (ignore query, ignore Cookie)',
    queryString: 'ignore',
    cookieBypass: 'do not vary',
    authorizationBypass: 'do not cache if Authorization is present',
    stale: 'none; hashed filename is the invalidation',
    purge: 'deploy new hashed assets; no year-long stale copies of old hashes',
    negativeCache: '404 for 60s',
  },
  'deploy-public-asset': {
    browserCacheControl: 'public, max-age=3600, must-revalidate',
    cloudflareTtl: 's-maxage=86400; Static Assets automatic edge cache',
    cacheKey: 'scheme + host + path (ignore query, ignore Cookie)',
    queryString: 'ignore',
    cookieBypass: 'do not vary',
    authorizationBypass: 'do not cache if Authorization is present',
    stale: 'none; filenames are not content-hashed',
    purge: 'Cloudflare Static Assets deploy replaces files; purge URL on deploy',
    negativeCache: '404 for 60s',
  },
  'control-files': {
    browserCacheControl: 'public, max-age=0, must-revalidate',
    cloudflareTtl: 's-maxage=3600; purge on deploy',
    cacheKey: 'scheme + host + path',
    queryString: 'ignore',
    cookieBypass: 'do not vary',
    authorizationBypass: 'not applicable',
    stale: 'none',
    purge: 'purge URL on deploy so robots/llms cannot stay stale for a year',
    negativeCache: '404 for 60s',
  },
  'deploy-static-html': {
    browserCacheControl: 'public, max-age=0, must-revalidate',
    cloudflareTtl: 's-maxage=86400, stale-while-revalidate=604800',
    cacheKey: 'scheme + host + path (ignore query, ignore Cookie)',
    queryString: 'ignore (canonicals strip search)',
    cookieBypass: 'do not vary on Cookie; UserMenu is client-side',
    authorizationBypass: 'bypass cache when Authorization is present',
    stale: 'serve stale up to 7 days while revalidating',
    purge: 'Cloudflare purge by URL on deploy; no Store/Campaign tags in B4.2',
    negativeCache: '404/410 for 60s; never cache 5xx',
  },
  'static-sitemap': {
    browserCacheControl: 'public, max-age=0, must-revalidate',
    cloudflareTtl: '3600s initially, 21600s in versioned Worker storage after one hour',
    cacheKey: 'scheme + host + path + Worker version and release phase when available',
    queryString: 'bypass',
    cookieBypass: 'bypass',
    authorizationBypass: 'bypass',
    stale: 'none',
    purge: 'purge discovery tag on deploy; dynamic sitemap stays on Vercel',
    negativeCache: 'never cache errors',
  },
  'locale-less-redirect': {
    browserCacheControl: 'public, max-age=86400',
    cloudflareTtl: '308 cached 86400s',
    cacheKey: 'scheme + host + path',
    queryString: 'ignore',
    cookieBypass: 'do not vary',
    authorizationBypass: 'not applicable',
    stale: 'none required',
    purge: 'purge on redirect-table change',
    negativeCache: 'n/a',
  },
  'root-locale-detect': {
    browserCacheControl: 'private, max-age=0, must-revalidate',
    cloudflareTtl: 'bypass CDN (Accept-Language)',
    cacheKey: 'uncached',
    queryString: 'ignore',
    cookieBypass: 'n/a',
    authorizationBypass: 'n/a',
    stale: 'none',
    purge: 'n/a',
    negativeCache: 'n/a',
  },
  'public-merchant-api': {
    browserCacheControl: 'public, max-age=0, must-revalidate',
    cloudflareTtl: '60s maximum from original read',
    cacheKey: 'host + merchant slug + experienceSlug + includeCatalogFrames',
    queryString: 'only canonical public profile and catalog variants',
    cookieBypass: 'bypass',
    authorizationBypass: 'bypass',
    stale: 'none',
    purge: 'same Store and Campaign tags as public discovery',
    negativeCache: 'never cache errors',
  },
  'public-catalog-api': {
    browserCacheControl: 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    cloudflareTtl: '3600s (match PUBLIC_CATALOG_CACHE_CONTROL)',
    cacheKey: 'scheme + host + path (ignore query, ignore Cookie)',
    queryString: 'ignore for these list endpoints (no required query)',
    cookieBypass: 'do not vary',
    authorizationBypass: 'bypass cache when Authorization is present',
    stale: 'SWR 86400s',
    purge: 'purge URL after catalog admin edits if freshness < 1h is required',
    negativeCache: 'do not cache 5xx; 404 n/a for list endpoints',
  },
  'public-html-offload': {
    browserCacheControl: 'public, max-age=0, must-revalidate',
    cloudflareTtl: 's-maxage=3600; exact allowlisted URL only',
    cacheKey: 'scheme + host + exact path; approved attribution query is ignored',
    queryString: 'allowlisted attribution only; unknown/RSC query bypasses',
    cookieBypass: 'bypass when Cookie is present',
    authorizationBypass: 'bypass when Authorization is present',
    stale: 'none',
    purge: 'exact URL purge after verified production deployment; Store/Campaign writes purge exact affected URLs',
    negativeCache: 'never cache redirects, errors, JSON, RSC, or Set-Cookie',
  },
  health: {
    browserCacheControl: 'no-store',
    cloudflareTtl: 'bypass',
    cacheKey: 'uncached',
    queryString: 'ignore',
    cookieBypass: 'n/a',
    authorizationBypass: 'n/a',
    stale: 'none',
    purge: 'n/a',
    negativeCache: 'n/a',
  },
  none: {
    browserCacheControl: 'do not cache at Cloudflare',
    cloudflareTtl: 'bypass',
    cacheKey: 'n/a',
    queryString: 'forward as-is to Vercel',
    cookieBypass: 'forward Cookie; never store',
    authorizationBypass: 'forward Authorization; never store',
    stale: 'n/a',
    purge: 'n/a',
    negativeCache: 'n/a',
  },
}

export const B4_PRODUCTION_PUBLIC_SLICE_MANIFEST: B4ManifestRow[] = [
  { route: '/', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'Next frontend owner = Vercel; root locale redirect is Next runtime HTML', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
  { route: '/:locale', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'Only the exact approved /en home is offloaded; all other locale homes remain Vercel-owned (single /_next/static producer)', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
  { route: '/:locale/try-on/glasses and /:locale/try-on/glasses/compare', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'Only canonical anonymous build snapshots for the nine supported locales. Session, query, Flight and all other try-on paths stay on Vercel.', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/:locale/{marketing,blog,brand,guide,face-shape,other try-on landing}', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'Next HTML references the Vercel client graph; CF must not emit a peer graph', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
  { route: 'locale-less marketing/SEO URLs', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'Next config 308 redirects are Next runtime; owned by Vercel', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
  { route: '/_next/static/*', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'FORBIDDEN on Cloudflare: the Next client artifact graph has one producer (Vercel). Serving CF-built /_next/static breaks Vercel-owned HTML (ChunkLoadError 2026-08-19)', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
  { route: '/en', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'exact force-static public HTML allowlist; Vercel remains the canonical producer and Cloudflare caches only the final anonymous 200 HTML', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/en/face-shape-detector', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'exact force-static public HTML allowlist; Vercel remains the canonical producer and Cloudflare caches only the final anonymous 200 HTML', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/en/what-glasses-suit-my-face', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'exact force-static public HTML allowlist; Vercel remains the canonical producer and Cloudflare caches only the final anonymous 200 HTML', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/en/ai-glasses-advisor', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'exact force-static public HTML allowlist; Vercel remains the canonical producer and Cloudflare caches only the final anonymous 200 HTML', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/en/virtual-glasses-try-on', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'exact force-static public HTML allowlist; Vercel remains the canonical producer and Cloudflare caches only the final anonymous 200 HTML', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/en/blog/ai-face-analysis-for-glasses-guide', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'exact force-static public HTML allowlist; Vercel remains the canonical producer and Cloudflare caches only the final anonymous 200 HTML', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/en/brand/gentle-monster', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'exact curated force-static public HTML allowlist; Vercel remains the canonical producer and Cloudflare caches only the final anonymous 200 HTML', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/favicon.ico, /public-media/*, /images/*, /home/*, /experience-heroes/*, /blog-covers/*, /assets/*', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'deploy-public-asset', invocation: 'static-asset', auth: 'none', reason: 'non-Next public files in .open-next/assets; finite TTL, not immutable', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/robots.txt, /llms.txt', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'control-files', invocation: 'static-asset', auth: 'none', reason: 'non-Next control files exist in .open-next/assets; conservative cache + deploy purge', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/sitemap.xml, /sitemaps/core.xml, /sitemaps/blog.xml', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'static-sitemap', invocation: 'worker', auth: 'none', reason: 'Cache only static XML produced by Vercel', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: 'Published blog hubs, selected articles, glasses-guide, style, sunglasses, EN face shape and hairstyle details', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'Only exact reviewed public documents', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: 'GET /api/store/merchants/:slug', methods: 'GET', backend: 'cloudflare', cachePolicy: 'public-merchant-api', invocation: 'worker', auth: 'none', reason: 'Only anonymous, origin-approved public catalog variants', rollbackClass: 'origin-fallback', cutoverClass: 'first' },
  { route: 'GET /api/health', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'health', invocation: 'worker', auth: 'none', reason: 'proven CF public read; not cacheable', rollbackClass: 'origin-fallback', cutoverClass: 'first' },
  { route: 'GET /api/glasses/brands|categories|face-shapes', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-catalog-api', invocation: 'worker', auth: 'none', reason: 'anonymous catalog lists via glasses data layer', rollbackClass: 'origin-fallback', cutoverClass: 'first' },
  { route: '/en/store/:merchantSlug', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'EN public Store HTML is produced by Vercel and cached only after strict anonymous-document checks; writes purge the exact Store URL', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/en/c/:merchantSlug/:experienceSlug', methods: 'GET,HEAD', backend: 'cloudflare', cachePolicy: 'public-html-offload', invocation: 'worker', auth: 'none', reason: 'EN public Campaign HTML is produced by Vercel and cached only after strict anonymous-document checks; writes purge the exact Campaign URL', rollbackClass: 'public-cdn', cutoverClass: 'first' },
  { route: '/:locale/store/:merchantSlug and /:locale/c/:merchantSlug/:experienceSlug (non-en)', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'Only STORE_CAMPAIGN_EDGE_LOCALES are in the first edge slice; other locales remain Vercel-owned', rollbackClass: 'keep-vercel', cutoverClass: 'later' },
  { route: '/:locale/category/*, /:locale/try/*', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'PROGRAMMATIC_SEO off; Vercel dynamicParams=false 404s all slugs', rollbackClass: 'keep-vercel', cutoverClass: 'later' },
  { route: '/:locale/discover, /:locale/style-explorer', methods: 'GET,HEAD', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'force-dynamic', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
  { route: '/api/auth/*, protected reads, merchant writes, MCP', methods: '*', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'session', reason: 'first slice excludes authenticated traffic', rollbackClass: 'keep-vercel', cutoverClass: 'later' },
  { route: '/_next/image, Stripe, Blob, AI, cron, admin', methods: '*', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'session', reason: 'VERCEL_REQUIRED capability boundary', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
  { route: 'unknown path or unknown method', methods: '*', backend: 'vercel', cachePolicy: 'none', invocation: 'vercel', auth: 'none', reason: 'fail to Vercel; no CF retry; Worker still invoked to proxy unless the path is a Static Asset', rollbackClass: 'keep-vercel', cutoverClass: 'vercel' },
]

/**
 * Proven 2026-08-17 from OpenNext 1.15.1 output on this branch.
 * HTML is NOT a Cloudflare Static Asset just because Next.js marked the route force-static.
 */
export const B4_OPENNEXT_ASSET_AUDIT = {
  provenAt: '2026-08-17',
  openNextAssetsFileCount: 291,
  htmlFilesInAssets: 1,
  localeHomeHtmlInAssets: false,
  seoHtmlInAssets: false,
  blogHtmlInAssets: false,
  brandHtmlInAssets: false,
  sitemapFilesInAssets: false,
  hashedStaticInAssets: true,
  faviconInAssets: true,
  robotsInAssets: true,
  llmsInAssets: true,
  publicImagesInAssets: true,
  htmlServedFrom: '.open-next/cache/*.cache via OpenNext Worker',
  wranglerRunWorkerFirst: false,
} as const

function cleanPath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1)
  return pathname
}

function isGetHead(method: string): boolean {
  return method === 'GET' || method === 'HEAD'
}

function localeAndRest(path: string): { locale: string; rest: string } | null {
  const match = path.match(/^\/([^/]+)(\/.*)?$/)
  if (!match) return null
  if (!locales.includes(match[1] as (typeof locales)[number])) return null
  return { locale: match[1], rest: match[2] || '' }
}

function isVercelRequired(path: string): boolean {
  return vercelRequiredPrefixes.some((prefix) => path === prefix || path.startsWith(prefix))
}

function isDeferredPublicHtml(path: string): boolean {
  const localized = localeAndRest(path)
  const rest = localized?.rest || path
  if (rest.startsWith('/store/')) return true
  if (rest.startsWith('/c/')) return true
  if (rest.startsWith('/category/')) return true
  if (rest.startsWith('/try/') || rest === '/try') return true
  if (rest === '/discover' || rest.startsWith('/discover/')) return true
  if (rest === '/style-explorer' || rest.startsWith('/style-explorer/')) return true
  if (rest === '/auth/signin' || rest === '/auth/error' || rest.startsWith('/auth/')) return true
  if (rest === '/merchant' || rest.startsWith('/merchant/')) return true
  if (rest === '/dashboard' || rest.startsWith('/dashboard/')) return true
  if (rest === '/payments' || rest.startsWith('/payments/')) return true
  if (rest.startsWith('/share/')) return true
  if (rest.startsWith('/user/')) return true
  if (path.startsWith('/admin')) return true
  if (path === '/sitemaps/dynamic.xml') return true
  if (path === '/api/glasses/frames' || path.startsWith('/api/glasses/frames/')) return true
  if (path === '/api/frames' || path.startsWith('/api/frames/')) return true
  if (path.startsWith('/api/store/merchants/')) return true
  if (path === '/api/try-on/history' || path === '/api/face-analysis/history' || path === '/api/user/balance') return true
  return false
}

function isHashedImmutable(path: string): boolean {
  return hashedImmutablePrefixes.some((prefix) => path.startsWith(prefix))
}

function isControlFile(path: string): boolean {
  return controlFilesExact.includes(path as (typeof controlFilesExact)[number])
}

function isStaticSitemap(path: string): boolean {
  return staticSitemapExact.includes(path as (typeof staticSitemapExact)[number])
}

function isDeployPublicAsset(path: string): boolean {
  if (deployPublicAssetExact.includes(path as (typeof deployPublicAssetExact)[number])) return true
  if (deployPublicAssetPrefixes.some((prefix) => path.startsWith(prefix))) return true
  if (/^\/google[a-z0-9]+\.html$/i.test(path)) return true
  return false
}

export function invocationModeForCacheClass(cacheClass: B4CacheClass): B4InvocationMode {
  if (cacheClass === 'hashed-immutable' || cacheClass === 'deploy-public-asset' || cacheClass === 'control-files') {
    return 'static-asset'
  }
  if (cacheClass === 'none') return 'vercel'
  return 'worker'
}

function isLocaleLessFirstSlice(path: string): boolean {
  if (localeLessMarketingExact.includes(path as (typeof localeLessMarketingExact)[number])) return true
  if (path.startsWith('/blog/')) return true
  if (path.startsWith('/brand/')) return true
  if (path.startsWith('/glasses-guide/')) return true
  if (path.startsWith('/face-shapes/')) return true
  if (path.startsWith('/style/')) return true
  if (path.startsWith('/sunglasses-for/')) return true
  if (path.startsWith('/hairstyles-for/')) return true
  if (path.startsWith('/try-on/')) return true
  if (path.startsWith('/store/')) return true
  if (path.startsWith('/c/')) return true
  if (path.startsWith('/category/')) return true
  if (path.startsWith('/try/')) return true
  return false
}

function isLocalizedFirstSlicePage(path: string): boolean {
  const localized = localeAndRest(path)
  if (!localized) return false
  if (localized.rest === '') return true
  if (localizedExactPages.includes(localized.rest as (typeof localizedExactPages)[number])) return true
  return localizedPrefixes.some((prefix) => localized.rest.startsWith(prefix))
}

function isFirstSliceApi(path: string): boolean {
  return (B4_FIRST_SLICE_APIS as readonly string[]).includes(path)
}

/**
 * RSC / Flight navigation (Next router prefetch, client-side navigation, and
 * `?_rsc=` payloads) is part of the Next client graph. The RSC response is emitted
 * by the same build that produced the HTML and client chunks, so it MUST be served
 * by the Next frontend owner (Vercel). Serving RSC from a different build would
 * reference chunk ids that do not exist in the peer graph.
 */
export function isRscRequest(request: Request): boolean {
  let url: URL
  try {
    url = new URL(request.url)
  } catch {
    return false
  }
  if (url.searchParams.has('_rsc')) return true
  const headers = request.headers
  if (!headers || typeof headers.get !== 'function') return false
  const rsc = headers.get('rsc') ?? headers.get('RSC')
  if (rsc != null && rsc !== '') return true
  if (headers.get('next-router-prefetch') != null) return true
  if (headers.get('next-router-state-tree') != null) return true
  const accept = headers.get('accept')
  if (accept && accept.toLowerCase().includes('text/x-component')) return true
  return false
}

/**
 * True for any request that is part of the Next frontend (HTML, RSC, or the Next
 * client artifact graph). These are owned by Vercel and must never be served by a
 * production Cloudflare Worker while B4_NEXT_FRONTEND_OWNER is `vercel`.
 */
export function isNextClientAssetPath(path: string): boolean {
  return isHashedImmutable(path)
}

export function isNextHtmlRoute(path: string): boolean {
  if (path === '/') return true
  if (isStaticSitemap(path)) return true
  if (isLocalizedFirstSlicePage(path)) return true
  if (isLocaleLessFirstSlice(path)) return true
  if (isDeferredPublicHtml(path)) return true
  return false
}

function decision(
  backend: B4Backend,
  routeClass: B4RouteClass,
  cutoverClass: B4CutoverClass,
  cacheClass: B4CacheClass,
): B4RouteDecision {
  const invocation = backend === 'vercel' ? 'vercel' : invocationModeForCacheClass(cacheClass)
  return {
    backend,
    routeClass,
    cutoverClass,
    cacheClass,
    invocation,
    countsAgainstWorkerQuota: invocation !== 'static-asset',
    auth: 'none',
    methods: 'GET,HEAD',
  }
}

export function classifyB4ProductionPublicSlice(request: Request): B4RouteDecision {
  const path = cleanPath(new URL(request.url).pathname)
  const method = request.method

  // --- Vercel owns the entire Next frontend (B4_NEXT_FRONTEND_OWNER = 'vercel') ---
  // RSC / Flight navigation is part of the Next client graph → always Vercel,
  // regardless of the path family (even paths that used to be CF-owned HTML).
  if (isRscRequest(request)) {
    return decision('vercel', 'vercel-required', 'vercel', 'none')
  }

  // /_next/static/* is the Next client artifact graph. It is FORBIDDEN on a
  // production Cloudflare Worker while Vercel owns the frontend: the shared
  // /_next/static namespace must have a single producer.
  if (isNextClientAssetPath(path)) {
    return decision('vercel', 'vercel-required', 'vercel', 'none')
  }

  // Capability boundary (Stripe/AI/Blob/cron/admin/auth/uploads/image opt, etc.).
  if (isVercelRequired(path)) {
    return decision('vercel', 'vercel-required', path.startsWith('/api/auth') || path.startsWith('/api/merchant') || path === '/api/mcp' ? 'later' : 'vercel', 'none')
  }

  // Non-GET/HEAD is never a public Cloudflare capability.
  if (!isGetHead(method)) {
    return decision('vercel', 'unknown-fallback', 'vercel', 'none')
  }

  const documentKind = discoveryKind(new URL(request.url).pathname, locales)
  if (documentKind && canShareDocument(request, documentKind)) {
    return documentKind === 'xml'
      ? decision('cloudflare', 'cf-ready', 'first', 'static-sitemap')
      : decision('cloudflare', 'public-html-offload', 'first', PUBLIC_HTML_OFFLOAD_CACHE_CLASS)
  }

  // Only the small exact, reviewed force-static public allowlist is eligible for
  // Worker Cache API offload. Unsafe variants fail open to Vercel; RSC/Flight
  // already returned above and never enter this capability.
  if (isPublicHtmlOffloadPath(path)) {
    if (!documentKind && isPublicHtmlOffloadEligible(request)) {
      return decision('cloudflare', 'public-html-offload', 'first', PUBLIC_HTML_OFFLOAD_CACHE_CLASS)
    }
    return decision('vercel', 'public-html-offload', 'vercel', PUBLIC_HTML_OFFLOAD_CACHE_CLASS)
  }

  // Cloudflare invokes the EN Store/Campaign wildcard routes, but this strict
  // classifier rejects roots, siblings, malformed slugs and unsafe variants.
  // Valid anonymous HTML is still Vercel-produced and only cached by the Worker.
  if (isStoreCampaignPublicHtmlPath(path)) {
    if (isStoreCampaignPublicHtmlEligible(request)) {
      return decision('cloudflare', 'public-html-offload', 'first', PUBLIC_HTML_OFFLOAD_CACHE_CLASS)
    }
    return decision('vercel', 'public-html-offload', 'vercel', PUBLIC_HTML_OFFLOAD_CACHE_CLASS)
  }

  // --- Approved Cloudflare NON-Next capabilities ---
  // Non-Next public static files (favicon, /images, /home, /experience-heroes,
  // /blog-covers, /assets) and control files (robots/llms) served as Static Assets.
  if (isControlFile(path)) {
    return decision('cloudflare', 'cf-ready', 'first', 'control-files')
  }

  if (isDeployPublicAsset(path)) {
    return decision('cloudflare', 'cf-ready', 'first', 'deploy-public-asset')
  }

  if (path.startsWith('/api/store/merchants/') && publicCatalogRequest(request)) {
    return decision('cloudflare', 'cf-ready', 'first', 'public-merchant-api')
  }

  // Approved lightweight public edge APIs (health + read-only glasses catalog).
  if (isFirstSliceApi(path)) {
    return decision('cloudflare', 'cf-ready', 'first', path === '/api/health' ? 'health' : 'public-catalog-api')
  }

  // --- Everything else is Next HTML / runtime → Vercel owns it ---
  // Root locale redirect, localized pages, locale-less marketing redirects, Next
  // sitemaps, and deferred dynamic HTML are all served by the Next frontend owner.
  if (isNextHtmlRoute(path)) {
    return decision('vercel', 'vercel-required', 'vercel', 'none')
  }

  // Fail-safe: any unknown path goes to Vercel.
  return decision('vercel', 'unknown-fallback', 'vercel', 'none')
}

export function shouldBypassPublicCache(request: Request, decision: B4RouteDecision): boolean {
  const documentKind = discoveryKind(new URL(request.url).pathname, locales)
  if (documentKind) return decision.backend !== 'cloudflare' || !canShareDocument(request, documentKind)
  if (decision.cacheClass === 'public-merchant-api') return !publicCatalogRequest(request)
  if (decision.cacheClass === PUBLIC_HTML_OFFLOAD_CACHE_CLASS) {
    return !(isPublicHtmlOffloadEligible(request) || isStoreCampaignPublicHtmlEligible(request))
  }
  if (decision.cacheClass === 'none' || decision.cacheClass === 'root-locale-detect' || decision.cacheClass === 'health') {
    return true
  }
  if (request.headers.get('authorization')) return true
  return false
}

export function productionFallbackOrigin(): string {
  return 'https://visutry.vercel.app'
}

export function productionPublicHost(): string {
  return 'www.visutry.com'
}
