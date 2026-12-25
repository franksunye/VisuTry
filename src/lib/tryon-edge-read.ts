import { idPattern, leafPattern, nonceHeader, approvalHeader, assetHeader, expiryHeader,
  mediaDecision, privateMediaPath, type Audience, type Part } from './tryon-edge-policy'

// Called only after the ordinary session, audience, ownership and retention
// checks. The nonce correlates two responses; it grants no permission.
export function authorizedMediaDecision(request: Request, audience: Audience, id: string,
  kind: Part, source: string, expiresAt: Date | null | undefined): Response | null {
  const nonce = request.headers?.get(nonceHeader)
  if (!nonce || !leafPattern.test(nonce) || !idPattern.test(id) ||
      process.env.VERCEL_ENV !== 'production' ||
      process.env.CONSUMER_MEDIA_R2_BUCKET?.trim() !== 'visutry-consumer-media-prod' ||
      process.env.TRYON_EDGE_READS === 'off') return null
  const prefix = 'r2:tryon/' + kind + '/'
  if (!source.startsWith(prefix)) return null
  const leaf = source.slice(prefix.length)
  if (kind === 'result' ? leaf !== id : !leafPattern.test(leaf)) return null
  const until = Math.min(Date.now() + 15000, expiresAt?.getTime() ?? Infinity)
  if (!Number.isFinite(until) || until <= Date.now()) return null
  const path = privateMediaPath(audience, id, kind)
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    [approvalHeader]: mediaDecision(path, nonce),
    [expiryHeader]: String(until),
  })
  // Only an opaque UUID for source media. No storage URL or signed capability.
  if (kind !== 'result') headers.set(assetHeader, leaf)
  return new Response(null, { status: 204, headers })
}
