import {
  mediaPrefix, facePhotoPrefix, parsePrivateMediaPath, parseFacePhotoPath, approvalHeader, assetHeader, expiryHeader,
  nonceHeader, mediaDecision, leafPattern,
} from '../src/lib/tryon-edge-policy'

type ObjectRead = {
  body: ReadableStream<Uint8Array>
  size: number
  key: string
  httpMetadata?: { contentType?: string; cacheControl?: string }
  customMetadata?: Record<string, string>
}

export interface PrivateMediaEnv {
  ROUTER_ENV?: string
  VERCEL_ORIGIN: string
  TRYON_MEDIA?: { put?: import('./private-upload').StageWrite; get(key: string): Promise<ObjectRead | null> }
}

const origin = 'https://visutry.vercel.app'
const maxBytes = 15 * 1024 * 1024
const mime = new Set(['image/jpeg', 'image/png', 'image/webp'])

function privateHeaders() {
  return new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
}

function closed(status: number) {
  return new Response(null, { status, headers: privateHeaders() })
}

// Build a fresh request. No caller-controlled routing, forwarding, range,
// internal decision, RSC, cache, authorization or storage headers.
function originRead(request: Request, path: string, nonce?: string) {
  const headers = new Headers({ accept: 'image/*', 'cache-control': 'no-store' })
  const cookie = request.headers.get('cookie')
  if (cookie) headers.set('cookie', cookie)
  if (nonce) headers.set(nonceHeader, nonce)
  return new Request(origin + path, {
    headers, redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(30000),
  })
}

function forward(response: Response, head: boolean) {
  // A decision, including a malformed one, must never become a client response.
  if (response.headers.has(approvalHeader) || response.headers.has(assetHeader) ||
      response.headers.has(expiryHeader) || response.status === 204) return closed(502)
  if (![200, 307, 400, 401, 403, 404, 410, 429, 500, 502, 503, 504].includes(response.status)) return closed(502)
  const type = response.headers.get('content-type') || ''
  if (response.status === 200 && !mime.has(type.split(';')[0].trim())) return closed(502)
  const headers = privateHeaders()
  if (response.status === 307) {
    const location = response.headers.get('location')
    if (!location || !location.startsWith('https://')) return closed(502)
    headers.set('Location', location)
  }
  if (response.status === 200 || type.startsWith('application/json')) headers.set('Content-Type', type)
  if (response.status === 200) headers.set('X-Visutry-Media-Source', 'origin')
  const body = head || response.status === 307 || !headers.has('content-type') ? null : response.body
  return new Response(body, { status: response.status, headers })
}

export async function privateMedia(request: Request, env: PrivateMediaEnv,
  send: (input: Request) => Promise<Response> = fetch): Promise<Response | null> {
  const url = new URL(request.url)
  if (!url.pathname.startsWith(mediaPrefix) && !url.pathname.startsWith(facePhotoPrefix)) return null
  const params = parseFacePhotoPath(url.pathname) ?? parsePrivateMediaPath(url.pathname)
  if (!params || env.ROUTER_ENV !== 'production' || env.VERCEL_ORIGIN !== origin ||
      url.origin !== 'https://www.visutry.com') return closed(404)
  const head = request.method === 'HEAD'
  if (request.method !== 'GET' && !head) return closed(405)
  const { audience, id, kind } = params
  const path = kind === 'face'
    ? '/api/face-analysis/' + id + '/photo'
    : '/api/' + (audience === 'admin' ? 'admin/' : '') + 'try-on/' + id + '/media/' + kind
  const fallback = async () => forward(await send(originRead(request, path)), head)
  try {
    if (!env.TRYON_MEDIA || url.search || head || request.headers.has('range') ||
        !request.headers.has('cookie')) return await fallback()
    const nonce = crypto.randomUUID()
    const decision = await send(originRead(request, path, nonce))
    if (decision.status !== 204) return forward(decision, false)
    const until = Number(decision.headers.get(expiryHeader))
    const control = (decision.headers.get('cache-control') || '').toLowerCase()
    if (decision.headers.get(approvalHeader) !== mediaDecision(url.pathname, nonce) ||
        !control.includes('no-store') || !Number.isSafeInteger(until) ||
        until <= Date.now() || until > Date.now() + 30000) return closed(502)
    const leaf = kind === 'result' ? id : decision.headers.get(assetHeader)
    if (!leaf || (kind !== 'result' && !leafPattern.test(leaf))) return closed(502)
    const key = kind === 'face' ? 'face-analysis/' + leaf : 'tryon/' + kind + '/' + leaf
    let object: ObjectRead | null
    try {
      object = await env.TRYON_MEDIA.get(key)
    } catch {
      // Storage outage only. The original handler authorizes again.
      return await fallback()
    }
    if (!object) return closed(404)
    const type = object.httpMetadata?.contentType
    if (object.key !== key || object.customMetadata?.['visutry-key'] !== key ||
        object.httpMetadata?.cacheControl !== 'private, no-store' ||
        !type || !mime.has(type) || !Number.isSafeInteger(object.size) ||
        object.size <= 0 || object.size > maxBytes || !object.body) {
      await object.body?.cancel()
      return closed(502)
    }
    if (until <= Date.now()) {
      await object.body.cancel()
      return closed(404)
    }
    const headers = privateHeaders()
    headers.set('Content-Type', type)
    headers.set('Content-Length', String(object.size))
    headers.set('X-Visutry-Media-Source', 'r2')
    return new Response(object.body, { headers })
  } catch {
    return closed(502)
  }
}
