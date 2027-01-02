// Disposable second-level cache for versioned, already published derivatives.
// Never grant a public bucket URL or reuse a consumer binding.
type Entry = {
  body: ReadableStream<Uint8Array>
  size: number
  uploaded: Date
  customMetadata?: Record<string, string>
  httpMetadata?: { contentType?: string }
}
export interface MerchantImageEnv {
  MERCHANT_IMAGE_CACHE?: {
    get(key: string): Promise<Entry | null>
    put(key: string, value: ArrayBuffer, options: {
      onlyIf: { etagDoesNotMatch: string }
      customMetadata: { identity: string }
      httpMetadata: { contentType: string }
    }): Promise<unknown>
  }
}
const maxSize = 256 * 1024
const lifetime = 86400 * 1000
const formats = new Set(['image/avif', 'image/webp', 'image/png', 'image/jpeg'])

// Use only after checking the current Store/Campaign publication. A fixed
// 8192 slots × 256 KiB bounds storage at 2 GiB even if lifecycle cleanup lags.
// On collision or stale data, use the optimizer without replacing that slot.
export async function readMerchantDerivative(
  bucket: MerchantImageEnv['MERCHANT_IMAGE_CACHE'], key: Request, source: string,
): Promise<{ image?: Response; save?: (image: Response) => Promise<void> }> {
  if (!bucket || (/^https:\/\/cdn\.shopify\.com\//i.test(source) && !/\?v=\d+$/.test(source))) return {}
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key.url))
    const identity = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('')
    const slot = 'v1/' + (parseInt(identity.slice(0, 4), 16) % 8192)
    const object = await bucket.get(slot)
    if (object) {
      const type = object.httpMetadata?.contentType
      const age = Date.now() - object.uploaded.getTime()
      if (object.customMetadata?.identity !== identity || !type || !formats.has(type) ||
          !(age >= 0 && age < lifetime) || !(object.size > 0 && object.size <= maxSize)) {
        await object.body.cancel()
        return {}
      }
      return { image: new Response(object.body, { headers: {
        'Content-Type': type, 'Cache-Control': 'public, max-age=300',
      } }) }
    }
    return { async save(image) {
      const size = Number(image.headers.get('content-length'))
      const contentType = image.headers.get('content-type') || ''
      if (!formats.has(contentType) || !(size > 0 && size <= maxSize)) return
      const data = await image.clone().arrayBuffer()
      if (data.byteLength !== size) return
      await bucket.put(slot, data, {
        onlyIf: { etagDoesNotMatch: '*' }, customMetadata: { identity }, httpMetadata: { contentType },
      })
    } }
  } catch {
    return {}
  }
}
