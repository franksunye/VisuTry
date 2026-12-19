import { TRY_ON_MEDIA_MAX_BYTES } from '@/lib/tryon-media'

/**
 * Normalize the multipart Content-Type before storing or sending the upload to AI.
 * Browsers may provide generic or mismatched metadata. The supported formats
 * remain JPEG, PNG and WebP; never infer a format from the filename alone.
 */
export async function normalizeFaceAnalysisUpload(entry: FormDataEntryValue | null): Promise<File | null> {
  if (!entry || typeof entry === 'string' || entry.size === 0 || entry.size > TRY_ON_MEDIA_MAX_BYTES) {
    return null
  }

  const head = new Uint8Array(await entry.slice(0, 16).arrayBuffer())
  const has = (offset: number, signature: number[]) =>
    signature.every((byte, index) => head[offset + index] === byte)

  const type = has(0, [0xff, 0xd8, 0xff]) ? 'image/jpeg'
    : has(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? 'image/png'
    : has(0, [0x52, 0x49, 0x46, 0x46]) && has(8, [0x57, 0x45, 0x42, 0x50]) ? 'image/webp'
    : null

  if (!type) return null
  if (entry.type === type) return entry
  return new File([entry], entry.name, { type, lastModified: entry.lastModified })
}
