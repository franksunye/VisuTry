import { requireAuthWithUser } from '@/lib/api-auth'
import { checkUserQuota } from '@/lib/quota'
import { reserveUpload } from '@/lib/private-upload-server'
import { idPattern } from '@/lib/tryon-edge-policy'

export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }
const denied = () => new Response(null, { status: 403, headers })

export async function POST(request: Request) {
  try {
    if (!process.env.PRIVATE_UPLOAD_CANARY_USER_ID ||
        request.headers.get('content-type') !== 'application/json' ||
        request.headers.get('origin') !== 'https://www.visutry.com' ||
        Number(request.headers.get('content-length')) > 1024) return denied()
    const auth = await requireAuthWithUser()
    if (!auth.ok || auth.user.id !== process.env.PRIVATE_UPLOAD_CANARY_USER_ID ||
        !checkUserQuota(auth.user).allowed) return denied()
    const { purpose, submission, owner } = await request.json()
    if (owner !== auth.user.id || typeof submission !== 'string' || !idPattern.test(submission) ||
        (purpose !== 'face' && purpose !== 'try-on')) return denied()
    const slot = await reserveUpload(owner, submission, purpose)
    return slot ? Response.json(slot, { headers }) : denied()
  } catch {
    return denied()
  }
}
