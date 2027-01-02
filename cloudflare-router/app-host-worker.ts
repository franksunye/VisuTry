import { publicMerchantCatalog } from './public-merchant-catalog'
import type { MerchantImageEnv } from './merchant-image-r2'
import { publicMerchantImage } from './public-merchant-image'
import { stageUpload } from './private-upload'
import { stagePath } from '../src/lib/private-upload-policy'
import { mediaPrefix, facePhotoPrefix } from '../src/lib/tryon-edge-policy'
import { privateMedia, type PrivateMediaEnv } from './private-media'
import { rejectNonApplicationPath } from './origin-guard'
import { discoverySnapshot } from './blog-snapshots'
import { acquisitionSnapshotRequest } from './acquisition-snapshot'
import { readStaticSitemap } from './static-sitemaps'
import { discoveryKind, discoveryPolicy, documentBypassReason } from './discovery-documents'
import { B4_LOCALES } from './b4-production-public-slice'
import { handleApprovedEdgeApi, isApprovedEdgeApi } from './approved-edge-api'
import {
  handlePublicHtmlOffload,
  isPublicHtmlOffloadPath,
  markPublicHtmlOffloadCacheStatus,
} from './public-html-offload'
import {
  isStoreCampaignPublicHtmlPath,
  isStoreCampaignPublicHtmlEligible,
  storeCampaignPublicHtmlCacheTag,
  storeCampaignPublicHtmlCacheKey,
  storeCampaignPublicHtmlRoute,
  STORE_CAMPAIGN_PUBLIC_HTML_CACHE_TTL_SECONDS,
} from './store-campaign-public-html'
import {
  classifyStagingPublicSlice,
  fallbackRequest,
  forceVercelForNextFrontend,
  rewriteFallbackLocation,
  routerLogFields,
  sanitizeWorkerException,
  withB4RouterHeaders,
} from './b4-staging-router'

interface Env extends PrivateMediaEnv, MerchantImageEnv {
  CF_VERSION_METADATA?: { id: string; timestamp: string }
  VERCEL_ORIGIN: string
  ASSETS: {
    fetch(request: Request): Promise<Response>
  }
  PUBLIC_HOST?: string
  NODE_ENV?: string
  ROUTER_ENV?: string
}

interface RouterExecutionContext {
  waitUntil(promise: Promise<unknown>): void
  passThroughOnException(): void
}

export default {
  async fetch(request: Request, env: Env, ctx: RouterExecutionContext): Promise<Response> {
    const pathname = new URL(request.url).pathname
    if (pathname.startsWith('/api/store/public-image/')) {
      const image = await publicMerchantImage(request, env, ctx)
      if (image) return image
    }
    if (pathname === stagePath) return stageUpload(request, env)
    if (pathname.startsWith(mediaPrefix) || pathname.startsWith(facePhotoPrefix)) {
      const media = await privateMedia(request, env)
      if (media) return media
    }
    const denied = rejectNonApplicationPath(request, env.ROUTER_ENV)
    if (denied) return denied
    // Vercel is the sole Next frontend owner. The hard guard ensures the Worker
    // never serves Next HTML client assets (`/_next/*`) or RSC/Flight.
    let decision = forceVercelForNextFrontend(request, classifyStagingPublicSlice(request))
    const startedAt = Date.now()
    const publicHost = env.PUBLIC_HOST || new URL(request.url).host
    const kind = discoveryKind(pathname, B4_LOCALES)
    const publicHtmlOffloadPath = kind !== null || isPublicHtmlOffloadPath(pathname) || isStoreCampaignPublicHtmlPath(pathname)
    const storeCampaignOffloadPath = isStoreCampaignPublicHtmlPath(pathname)
    const storeCampaignRoute = storeCampaignPublicHtmlRoute(pathname)
    const publicHtmlSurface = storeCampaignRoute?.surface || kind || (isPublicHtmlOffloadPath(pathname) ? 'CONSUMER' : null)
    const productionPublicHtmlOffload = env.ROUTER_ENV === 'production' && publicHtmlOffloadPath

    // The allowlist is production-only. A staging Worker must proxy the exact
    // page to Vercel rather than silently serving a different edge response.
    if ((publicHtmlOffloadPath || decision.cacheClass === 'public-merchant-api') && env.ROUTER_ENV !== 'production') {
      decision = {
        ...decision,
        backend: 'vercel',
        routeClass: 'vercel-required',
        cutoverClass: 'vercel',
        cacheClass: 'none',
        invocation: 'vercel',
        countsAgainstWorkerQuota: true,
      }
    }

    // For analytics-only variants, use a verified local build object or
    // continue with the untouched Vercel request. Never fill a shared cache
    // from these requests, even on legacy pages that allow a Next fallback.
    if (productionPublicHtmlOffload && kind === 'html' && decision.backend === 'vercel') {
      const lookup = acquisitionSnapshotRequest(request)
      if (lookup) {
        const route = forceVercelForNextFrontend(lookup, classifyStagingPublicSlice(lookup))
        if (route.backend === 'cloudflare') {
          const snapshot = await discoverySnapshot(lookup, env.ASSETS)
          if (snapshot) {
            const latencyMs = Date.now() - startedAt
            console.log(JSON.stringify({
              ...routerLogFields(request, route, snapshot.status, latencyMs),
              surface: 'html', edgeCache: 'STATIC', origin: 'assets', acquisition: true,
            }))
            const headers = new Headers(snapshot.headers)
            headers.set('cache-control', 'private, no-store')
            headers.set('x-visutry-edge-cache', 'STATIC')
            return withB4RouterHeaders(new Response(request.method === 'HEAD' ? null : snapshot.body, { headers }), route, latencyMs)
          }
        }
      }
    }

    if (productionPublicHtmlOffload && decision.backend === 'cloudflare') {
      try {
        if (kind === 'xml') {
          const asset = await readStaticSitemap(request, env.ASSETS)
          if (asset) {
            const latencyMs = Date.now() - startedAt
            console.log(JSON.stringify({
              ...routerLogFields(request, decision, asset.status, latencyMs),
              surface: 'xml', edgeCache: 'STATIC', origin: 'assets',
            }))
            return withB4RouterHeaders(asset, decision, latencyMs)
          }
        }
        const result = await handlePublicHtmlOffload(request, {
          fetchOrigin: async (originRequest) => {
            if (kind === 'html') {
              const snapshot = await discoverySnapshot(request, env.ASSETS, path =>
                fetch(new Request(new URL(path, env.VERCEL_ORIGIN), { redirect: 'manual' })))
              if (snapshot) return snapshot
            }
            // A shared fill must not forward arbitrary client-provided routing headers.
            const source = kind ? new Request(originRequest.url, {
              headers: { accept: kind === 'xml' ? 'application/xml' : 'text/html' },
            }) : originRequest
            return fetch(fallbackRequest(source, env.VERCEL_ORIGIN))
          },
          waitUntil: (promise) => ctx.waitUntil(promise),
        }, kind ? discoveryPolicy(kind, env.CF_VERSION_METADATA, pathname) : storeCampaignOffloadPath ? {
          isEligible: isStoreCampaignPublicHtmlEligible,
          cacheKey: storeCampaignPublicHtmlCacheKey,
          cacheTag: storeCampaignPublicHtmlCacheTag,
          ttlSeconds: STORE_CAMPAIGN_PUBLIC_HTML_CACHE_TTL_SECONDS,
        } : undefined)
        const latencyMs = Date.now() - startedAt
        console.log(JSON.stringify({
          ...routerLogFields(request, decision, result.response.status, latencyMs),
          ...(kind === 'html' ? {
            family: pathname.split('/')[2], locale: pathname.split('/')[1],
            documentStore: result.response.headers.get('x-visutry-html-store') || 'canonical',
          } : {}),
          ...(publicHtmlSurface ? { surface: publicHtmlSurface, edgeCache: result.status,
            origin: result.status === 'HIT' ? 'cache' : result.response.headers.get('x-visutry-html-source') || 'vercel' } : {}),
        }))
        return withB4RouterHeaders(
          kind ? rewriteFallbackLocation(result.response, env.VERCEL_ORIGIN, publicHost) : result.response,
          decision, latencyMs,
        )
      } catch (error) {
        const latencyMs = Date.now() - startedAt
        const { errorClass, errorDetail } = sanitizeWorkerException(error)
        console.log(JSON.stringify({
          ...routerLogFields(request, decision, 502, latencyMs, errorClass),
          errorDetail,
        }))
        return new Response('Upstream unavailable', {
          status: 502,
          headers: {
            'content-type': 'text/plain; charset=utf-8',
            'x-visutry-router-backend': decision.backend,
            'x-visutry-router-class': decision.routeClass,
            'x-visutry-router-layer': 'layer2-worker',
            'x-visutry-router-invocation': decision.invocation,
            'x-visutry-router-cache': decision.cacheClass,
            'x-visutry-router-latency-ms': String(latencyMs),
            'x-visutry-edge-cache': 'BYPASS',
          },
        })
      }
    }

    // Wrangler serves known variants before invoking the Worker. During staggered
    // deploys the same generated path is also available in the Next public tree.
    if (pathname.startsWith('/public-media/') && decision.backend === 'cloudflare') {
      return fetch(fallbackRequest(request, env.VERCEL_ORIGIN))
    }

    if (decision.backend === 'cloudflare' && decision.cacheClass !== 'public-merchant-api') {
      try {
        const response = isApprovedEdgeApi(request)
          ? await handleApprovedEdgeApi(request, env)
          // Production Cloudflare owns only non-Next static assets and the
          // explicitly approved edge APIs. A missing Static Asset is a 404;
          // Next HTML/RSC and all other application work go to Vercel below.
          : await env.ASSETS.fetch(request)
        const latencyMs = Date.now() - startedAt
        console.log(JSON.stringify(routerLogFields(request, decision, response.status, latencyMs)))
        return withB4RouterHeaders(response, decision, latencyMs)
      } catch (error) {
        const latencyMs = Date.now() - startedAt
        const { errorClass, errorDetail } = sanitizeWorkerException(error)
        console.log(JSON.stringify({
          ...routerLogFields(request, decision, 500, latencyMs, errorClass),
          errorDetail,
        }))
        const previewHost = new URL(request.url).host.endsWith('.workers.dev')
        return new Response(
          previewHost
            ? JSON.stringify({ error: errorClass, detail: errorDetail })
            : 'Internal Server Error',
          {
            status: 500,
            headers: {
              'content-type': previewHost ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
              'x-visutry-router-backend': decision.backend,
              'x-visutry-router-class': decision.routeClass,
              'x-visutry-router-layer': 'layer2-worker',
              'x-visutry-router-invocation': decision.invocation,
              'x-visutry-router-cache': decision.cacheClass,
              'x-visutry-router-latency-ms': String(latencyMs),
            },
          },
        )
      }
    }

    try {
      const response = decision.cacheClass === 'public-merchant-api'
        ? await publicMerchantCatalog(request, source => fetch(fallbackRequest(source, env.VERCEL_ORIGIN)),
          promise => ctx.waitUntil(promise))
        : await fetch(fallbackRequest(request, env.VERCEL_ORIGIN))
      const latencyMs = Date.now() - startedAt
      console.log(JSON.stringify({
        ...routerLogFields(request, decision, response.status, latencyMs),
        ...(decision.cacheClass === 'public-merchant-api' ? {
          surface: 'MERCHANT_CATALOG', edgeCache: response.headers.get('x-visutry-catalog-cache'),
        } : {}),
        ...(kind === 'html' ? { family: pathname.split('/')[2], locale: pathname.split('/')[1],
          documentBypass: documentBypassReason(request) } : {}),
        ...(publicHtmlSurface ? { surface: publicHtmlSurface, edgeCache: 'BYPASS', origin: 'vercel' } : {}),
      }))
      const responseWithOffloadStatus = productionPublicHtmlOffload
        ? markPublicHtmlOffloadCacheStatus(request, response, 'BYPASS')
        : response
      return withB4RouterHeaders(
        rewriteFallbackLocation(responseWithOffloadStatus, env.VERCEL_ORIGIN, publicHost),
        decision,
        latencyMs,
      )
    } catch (error) {
      const latencyMs = Date.now() - startedAt
      const errorClass = error instanceof Error ? error.name : 'upstream-fetch-failed'
      console.log(JSON.stringify(routerLogFields(request, decision, 502, latencyMs, errorClass)))
      return new Response('Upstream unavailable', {
        status: 502,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'x-visutry-router-backend': decision.backend,
          'x-visutry-router-class': decision.routeClass,
          'x-visutry-router-layer': 'layer3-vercel',
          'x-visutry-router-invocation': decision.invocation,
          'x-visutry-router-cache': decision.cacheClass,
          'x-visutry-router-latency-ms': String(latencyMs),
        },
      })
    }
  },
}
