import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { assertDatabaseEnvironment, isLoopbackDatabaseUrl } from '@/lib/app-environment'
import { prisma } from '@/lib/prisma'
import { createStoreRuntime } from '@/modules/store/application'
import { requireOperableStoreSession } from '@/modules/store/application/require-store-session'
import { reserveStylistCall } from '@/modules/store/application/veyra-budget'
import { readStoreCapabilityToken } from '@/modules/store/infrastructure'
import { isCanonicalVisuTryDemo } from '@/modules/store/domain/prepared-demo-results'
import { VISUTRY_DEMO_MERCHANT_SLUG } from '@/modules/store/domain/visutry-demo-identity'
import { advise } from '@/modules/store/domain/veyra-advisor'
import {
  inferStylistIntent, invokeStylistTransport, isStylistModelConfigured,
} from '@/modules/store/infrastructure/veyra-llm'

export const dynamic = 'force-dynamic'
const frame = z.enum(['Rowan', 'Lane'])
const brief = z.strictObject({
  occasion: z.enum(['work', 'everyday', 'social']),
  impression: z.enum(['polished', 'approachable', 'expressive']),
})
const schema = z.strictObject({
  consent: z.literal(true), sessionId: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),
  text: z.string().trim().min(1).max(400), previous: frame, brief,
  memory: z.strictObject({
    first: frame.optional(), excluded: z.array(frame).max(2).optional(),
    pending: brief.extend({ shape: frame }).optional(),
  }),
})

const headers = { 'Cache-Control': 'private, no-store, max-age=0' }
function fallback(status: number) {
  return NextResponse.json({ intent: null }, { status, headers })
}

// This fixture is confined to the isolated local demo with no provider key.
function isolated() {
  return process.env.APP_ENV === 'local' && !process.env.VERCEL && !process.env.VERCEL_ENV &&
    process.env.NODE_ENV !== 'production' && process.env.ENABLE_MOCKS === 'true' &&
    process.env.VISUTRY_LOCAL_DEMO_PROVIDER_MODE === 'blocked' &&
    process.env.VEYRA_LOCAL_INTENT_FIXTURE === '1' && !process.env.KIE_API_KEY &&
    isLoopbackDatabaseUrl(process.env.DATABASE_URL)
}

export async function GET() {
  return NextResponse.json({ available: isolated() || isStylistModelConfigured() }, { headers })
}

async function readBody(request: NextRequest) {
  if (!request.body || Number(request.headers.get('content-length')) > 4096) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let json = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 4096) return null
      json += decoder.decode(value, { stream: true })
    }
    return JSON.parse(json + decoder.decode()) as unknown
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}

export async function POST(request: NextRequest) {
  try {
    const mock = isolated()
    if (!mock && !isStylistModelConfigured()) return fallback(503)
    // NextURL normalizes 127.0.0.1 to localhost. Match the isolated runner's exact origin.
    const origin = request.headers.get('origin')
    if (!origin || (mock ? origin !== 'http://127.0.0.1:3002' || origin !== process.env.NEXTAUTH_URL :
      !['https://visutry.com', 'https://www.visutry.com'].includes(origin)) ||
      (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin') ||
      request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return fallback(403)
    const capability = readStoreCapabilityToken(request)
    if (!capability) return fallback(403)
    const parsed = schema.safeParse(await readBody(request))
    if (!parsed.success) return fallback(400)
    const { sessionId, text, previous, memory, brief } = parsed.data
    const input = { text, previous, memory, brief }
    // Reject even a manually constructed request for a locally handled constraint.
    if (!advise(brief, text, previous, memory).needsModel ||
      /https?:\/\/|www\.|@|(?:\d[ .()+-]*){7}/i.test(text)) return fallback(422)
    if (mock) {
      await assertDatabaseEnvironment({ client: prisma, expectedEnvironment: 'local',
        expectedDatabaseIdentity: process.env.VISUTRY_DATABASE_IDENTITY || 'missing' })
    }
    const runtime = createStoreRuntime()
    const merchant = await runtime.merchants.findBySlug(VISUTRY_DEMO_MERCHANT_SLUG)
    if (!merchant || merchant.status !== 'ACTIVE' || !isCanonicalVisuTryDemo(merchant)) return fallback(403)
    const session = await requireOperableStoreSession({
      sessions: runtime.sessions, merchantId: merchant.id, merchantSessionId: sessionId,
      capabilityToken: capability, experiences: runtime.experiences, requireShopperActions: true,
    })
    if (!session.experienceId || session.locale !== 'en') return fallback(403)
    const experience = await runtime.experiences.findByMerchantAndId(merchant.id, session.experienceId)
    if (experience?.type !== 'STORE' || experience.status !== 'ACTIVE') return fallback(403)
    if (request.signal.aborted) return fallback(408)
    if (!await reserveStylistCall(merchant.id, session, capability, input)) return fallback(429)
    const intent = mock
      ? await invokeStylistTransport(input, async () => Response.json({ choices: [{ finish_reason: 'stop',
        message: { role: 'assistant', content: '{"action":"refine","occasion":"social","impression":"polished"}' },
      }] }))
      : await inferStylistIntent(input)
    return NextResponse.json({ intent }, { headers })
  } catch {
    // No request, session capability or provider exception in error telemetry.
    return fallback(403)
  }
}
