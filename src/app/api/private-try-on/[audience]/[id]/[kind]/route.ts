import type { NextRequest } from 'next/server'
import { GET as ownerRead } from '@/app/api/try-on/[id]/media/[kind]/route'
import { GET as adminRead } from '@/app/api/admin/try-on/[id]/media/[kind]/route'
import { parsePrivateMediaPath } from '@/lib/tryon-edge-policy'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// Cloudflare quota fail-open still reaches the original protected handlers.
export async function GET(request: NextRequest) {
  const params = parsePrivateMediaPath(new URL(request.url).pathname)
  if (!params) return new Response(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  const handler = params.audience === 'admin' ? adminRead : ownerRead
  const response = await handler(request, { params })
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Robots-Tag', 'noindex, nofollow')
  return new Response(response.body, { status: response.status, headers })
}
