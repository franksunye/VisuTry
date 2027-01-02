import { idPattern, leafPattern, nonceHeader, approvalHeader, assetHeader, expiryHeader,
  mediaDecision, privateMediaPath, facePhotoPrefix, type Audience, type Part } from './tryon-edge-policy'

function enabled(id: string) {
  return idPattern.test(id) && process.env.VERCEL_ENV === 'production' &&
    process.env.CONSUMER_MEDIA_R2_BUCKET?.trim() === 'visutry-consumer-media-prod' &&
    process.env.TRYON_EDGE_READS !== 'off'
}

function faceLeaf(id: string, source: string) {
  const prefix = 'r2:face-analysis/'
  if (!enabled(id) || !source.startsWith(prefix)) return null
  const leaf = source.slice(prefix.length)
  return leafPattern.test(leaf) ? leaf : null
}

// Only a task ID leaves the application. Legacy references retain their original URL.
export function faceAnalysisPhotoPath(id: string, source: string) {
  return faceLeaf(id, source)
    ? facePhotoPrefix + id + '/photo'
    : '/api/face-analysis/' + encodeURIComponent(id) + '/photo'
}

export function authorizedFacePhotoDecision(request: Request, id: string, task: {
  userImageUrl: string; metadata: unknown; retentionStatus?: string; expiresAt?: Date | null
}) {
  if (task.retentionStatus !== 'ACTIVE' || !task.metadata || typeof task.metadata !== 'object' ||
      Array.isArray(task.metadata) || !('mediaProvider' in task.metadata) || task.metadata.mediaProvider !== 'r2') return null
  const leaf = faceLeaf(id, task.userImageUrl)
  if (!leaf) return null
  return decision(request, facePhotoPrefix + id + '/photo', leaf, task.expiresAt)
}

// Called only after the ordinary session, audience, ownership and retention
// checks. The nonce correlates two responses; it grants no permission.
export function authorizedMediaDecision(request: Request, audience: Audience, id: string,
  kind: Part, source: string, expiresAt: Date | null | undefined): Response | null {
  if (!enabled(id)) return null
  const prefix = 'r2:tryon/' + kind + '/'
  if (!source.startsWith(prefix)) return null
  const leaf = source.slice(prefix.length)
  if (kind === 'result' ? leaf !== id : !leafPattern.test(leaf)) return null
  return decision(request, privateMediaPath(audience, id, kind), kind === 'result' ? null : leaf, expiresAt)
}

function decision(request: Request, path: string, leaf: string | null, expiresAt?: Date | null) {
  const nonce = request.headers?.get(nonceHeader)
  if (!nonce || !leafPattern.test(nonce)) return null
  const until = Math.min(Date.now() + 15000, expiresAt?.getTime() ?? Infinity)
  if (!Number.isFinite(until) || until <= Date.now()) return null
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    [approvalHeader]: mediaDecision(path, nonce),
    [expiryHeader]: String(until),
  })
  // Only an opaque UUID for source media. No storage URL or signed capability.
  if (leaf) headers.set(assetHeader, leaf)
  return new Response(null, { status: 204, headers })
}
