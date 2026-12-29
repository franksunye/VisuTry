import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth-runtime'
import { getDesignState, mutateDesign } from '@/modules/merchant/application/store-design'
import { MerchantAccessError } from '@/modules/merchant/application/merchant-access'
import { BrandKitError } from '@/modules/merchant/domain/merchant-brand-kit'
import { DesignError } from '@/modules/merchant/domain/store-design-command'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Params = { params: { merchantId: string; experienceId: string } }
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }

function failure(error: unknown) {
  if (error instanceof MerchantAccessError || error instanceof BrandKitError || error instanceof DesignError) {
    const status = error instanceof DesignError ? error.status : error.httpStatus
    return NextResponse.json({ success: false, error: error.code }, { status, headers })
  }
  return NextResponse.json({ success: false, error: 'DESIGN_UNAVAILABLE' }, { status: 503, headers })
}

// No multipart, uploads, or arbitrary extras on the configuration endpoint.
async function readCommand(request: NextRequest): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new DesignError('JSON_REQUIRED', 415)
  }
  const reader = request.body?.getReader()
  if (!reader) throw new DesignError('INVALID_DESIGN_REQUEST')
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > 16384) {
        await reader.cancel().catch(() => undefined)
        throw new DesignError('DESIGN_REQUEST_TOO_LARGE', 413)
      }
      chunks.push(value)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch (error) {
    if (error instanceof DesignError) throw error
    throw new DesignError('INVALID_DESIGN_REQUEST')
  } finally {
    reader.releaseLock()
  }
}

export async function GET(_request: NextRequest, { params }: Params) {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response
  try {
    const data = await getDesignState(auth.userId, params.merchantId, params.experienceId)
    return NextResponse.json({ success: true, data }, { headers })
  } catch (error) {
    return failure(error)
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response
  try {
    const command = await readCommand(request)
    const data = await mutateDesign(auth.userId, params.merchantId, params.experienceId, command)
    return NextResponse.json({ success: true, data }, { headers })
  } catch (error) {
    return failure(error)
  }
}
