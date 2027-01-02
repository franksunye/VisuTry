import type { NextRequest } from 'next/server'
import { GET as photo } from '@/app/api/face-analysis/[id]/photo/route'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// During rollout or a Worker quota fallback, use the same authenticated photo handler.
export async function GET(request: NextRequest, context: { params: { id: string } }) {
  const response = await photo(request, context)
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Robots-Tag', 'noindex, nofollow')
  return new Response(response.body, { status: response.status, headers })
}
