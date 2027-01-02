// Pure contract shared by Next and the Worker. No credentials, URL parsing
// from database values, or caller-selected storage paths.
export type Audience = 'owner' | 'admin'
export type Part = 'result' | 'user' | 'item'
export const idPattern = /^[a-zA-Z0-9_-]{1,128}$/
export const leafPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
export const mediaPrefix = '/api/try-on/authorized/'
export const facePhotoPrefix = '/api/face-analysis/authorized/'
export const nonceHeader = 'x-visutry-read-request'
export const approvalHeader = 'x-visutry-read-decision'
export const assetHeader = 'x-visutry-media-id'
export const expiryHeader = 'x-visutry-read-until'

export function privateMediaPath(audience: Audience, id: string, kind: Part) {
  return mediaPrefix + audience + '/' + id + '/media/' + kind
}

export function parseFacePhotoPath(path: string) {
  if (!path.startsWith(facePhotoPrefix)) return null
  const id = path.slice(facePhotoPrefix.length).split('/')[0]
  if (!idPattern.test(id) || path !== facePhotoPrefix + id + '/photo') return null
  return { audience: 'owner', id, kind: 'face' } as const
}

export function parsePrivateMediaPath(path: string) {
  const m = /^\/api\/try-on\/authorized\/(admin|owner)\/([a-zA-Z0-9_-]{1,128})\/media\/(result|user|item)$/.exec(path)
    ?? /^\/api\/private-try-on\/(admin|owner)\/([a-zA-Z0-9_-]{1,128})\/(result|user|item)$/.exec(path)
  if (!m || m[0] !== path) return null
  return { audience: m[1] as Audience, id: m[2], kind: m[3] as Part }
}

// A decision is valid only inside the specific server-to-server fetch that
// requested it. No endpoint accepts decisions or asset IDs as authorization.
export function mediaDecision(path: string, nonce: string) {
  return 'v1:' + path + ':' + nonce
}
