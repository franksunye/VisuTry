import { createHmac } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import type { StylistInput } from '../infrastructure/veyra-llm'

export const VEYRA_MAX_CALLS = { day: 50, minute: 8, session: 4 } as const
class Exhausted extends Error {}

// Count dispatches, including failed or timed-out attempts. Reserve all slots
// before leaving Postgres. Never hold locks while awaiting an external model.
// The merchant-wide row is always acquired first to serialize across instances.
export async function reserveStylistCall(
  merchantId: string, session: { id: string; createdAt: Date }, capability: string, input: StylistInput,
): Promise<boolean> {
  const now = Date.now()
  const day = new Date(Math.floor(now / 86400000) * 86400000)
  const minute = new Date(Math.floor(now / 60000) * 60000)
  const digest = (s: string) => createHmac('sha256', capability).update(s).digest('hex')
  const sessionKey = digest(session.id)
  const turn = digest(JSON.stringify([session.id, input.text.trim().normalize('NFKC').toLowerCase(),
    input.brief, input.previous, input.memory]))
  try {
    await prisma.$transaction(async tx => {
      const take = async (bucket: string, windowStart: Date, max: number) => {
        const key = { merchantId, bucket: 'veyra:' + bucket, windowStart }
        const result = await tx.storeAbuseCounter.upsert({
          where: { merchantId_bucket_windowStart: key },
          create: { ...key, count: 1 }, update: { count: { increment: 1 } }, select: { count: true },
        })
        if (result.count > max) throw new Exhausted()
      }
      await take('day', day, VEYRA_MAX_CALLS.day)
      await take('minute', minute, VEYRA_MAX_CALLS.minute)
      await take('session:' + sessionKey, session.createdAt, VEYRA_MAX_CALLS.session)
      await take('turn:' + turn, session.createdAt, 1)
    })
    return true
  } catch (error) {
    if (error instanceof Exhausted) return false
    throw error
  }
}
