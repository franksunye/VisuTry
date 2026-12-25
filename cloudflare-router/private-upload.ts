import { idPattern, leafPattern } from '../src/lib/tryon-edge-policy'
import { stagePath, imageFields, uploadLimit, validReceipt } from '../src/lib/private-upload-policy'
import { normalizeFaceAnalysisUpload } from '../src/lib/face-analysis-upload'

export type StageWrite = (key: string, data: ArrayBuffer, options: {
  onlyIf: { etagDoesNotMatch: string }
  httpMetadata: { contentType: string; cacheControl: string }
  customMetadata: Record<string, string>
}) => Promise<{ key: string } | null>

interface StageEnv {
  ROUTER_ENV?: string
  VERCEL_ORIGIN: string
  TRYON_MEDIA?: { put?: StageWrite }
}

const origin = 'https://visutry.vercel.app'
const site = 'https://www.visutry.com'
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' }
const reject = () => new Response(null, { status: 403, headers })

// Stage only. Never call submit, model providers, or billing here.
export async function stageUpload(request: Request, env: StageEnv, send: (input: Request) => Promise<Response> = fetch) {
  try {
    const size = Number(request.headers.get('content-length'))
    const cookie = request.headers.get('cookie')
    const bucket = env.TRYON_MEDIA
    if (request.url !== site + stagePath || request.method !== 'POST' ||
        request.headers.get('origin') !== site || request.headers.get('sec-fetch-site') !== 'same-origin' ||
        !request.headers.get('content-type')?.startsWith('multipart/form-data;') ||
        request.headers.has('content-encoding') || !Number.isSafeInteger(size) || size <= 0 ||
        size > uploadLimit + 32768 || !cookie || !bucket?.put ||
        env.ROUTER_ENV !== 'production' || env.VERCEL_ORIGIN !== origin) return reject()
    const body = await request.formData()
    const purpose = body.get('purpose')
    const owner = body.get('expectedUserId')
    const submission = body.get('clientSubmissionId')
    if ((purpose !== 'face' && purpose !== 'try-on') || typeof owner !== 'string' || !idPattern.test(owner) ||
        typeof submission !== 'string' || !idPattern.test(submission)) return reject()
    const fields = imageFields(purpose)
    const names = ['purpose', 'expectedUserId', 'clientSubmissionId', ...fields]
    if (Array.from(body.keys()).length !== names.length || names.some(key => body.getAll(key).length !== 1)) return reject()
    const images: File[] = []
    for (const name of fields) {
      const entry = body.get(name)
      const file = await normalizeFaceAnalysisUpload(entry)
      if (!file || (purpose === 'try-on' && entry !== file)) return reject()
      images.push(file)
    }
    if (images.reduce((sum, file) => sum + file.size, 0) > uploadLimit) return reject()
    const auth = await send(new Request(origin + '/api/private-upload/reserve', {
      method: 'POST', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(7000),
      headers: { cookie, 'content-type': 'application/json', origin: site },
      body: JSON.stringify({ purpose, owner, submission }),
    }))
    if (auth.status !== 200 || !auth.headers.get('cache-control')?.includes('no-store')) return reject()
    const { ids, receipt, until } = await auth.json()
    if (!validReceipt(receipt) || !Number.isSafeInteger(until) || until <= Date.now() ||
        until > Date.now() + 120000 || !Array.isArray(ids) || ids.length !== images.length ||
        !ids.every(id => typeof id === 'string' && leafPattern.test(id))) return reject()
    for (const [i, image] of images.entries()) {
      const prefix = purpose === 'face' ? 'face-analysis/' : i ? 'tryon/item/' : 'tryon/user/'
      const key = prefix + ids[i]
      if (Date.now() >= until) return reject()
      const result = await bucket.put(key, await image.arrayBuffer(), {
        onlyIf: { etagDoesNotMatch: '*' },
        httpMetadata: { contentType: image.type, cacheControl: 'private, no-store' },
        customMetadata: { 'visutry-key': key },
      })
      if (result?.key !== key) return reject()
    }
    return Date.now() < until ? Response.json({ receipt }, { headers }) : reject()
  } catch {
    // Partial writes remain tracked for cleanup. Never return origin errors or keys.
    return reject()
  }
}
