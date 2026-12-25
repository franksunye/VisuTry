import { randomUUID } from 'node:crypto'
import { encode, decode } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { consumerMediaWriteProvider, r2Reference } from '@/lib/consumer-media-reference'
import { readR2Media } from '@/lib/consumer-r2-media'
import { normalizeFaceAnalysisUpload } from '@/lib/face-analysis-upload'
import { idPattern, leafPattern } from './tryon-edge-policy'
import { imageFields, receiptField, uploadLimit, validReceipt, type Purpose } from './private-upload-policy'

const lifeSeconds = 120

// Dedicated encryption key. Never share the session signing key with this protocol or Worker.
function keyFor(owner: string) {
  const key = process.env.PRIVATE_UPLOAD_SECRET
  if (process.env.VERCEL_ENV !== 'production' ||
      !idPattern.test(owner) || !owner ||
      !key || key.trim().length < 32 || key === process.env.NEXTAUTH_SECRET ||
      process.env.CONSUMER_MEDIA_R2_BUCKET?.trim() !== 'visutry-consumer-media-prod' ||
      consumerMediaWriteProvider(owner) !== 'r2') return null
  return key
}

function references(purpose: Purpose, ids: string[]) {
  return purpose === 'face' ? [r2Reference('face-analysis/' + ids[0])]
    : [r2Reference('tryon/user/' + ids[0]), r2Reference('tryon/item/' + ids[1])]
}

// The Worker can only ask for fresh slots. It cannot supply a storage reference.
export async function reserveUpload(owner: string, submission: string, purpose: Purpose) {
  const secret = keyFor(owner)
  if (process.env.NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE !== 'enabled' || !secret || !idPattern.test(submission)) return null
  const ids = imageFields(purpose).map(() => randomUUID())
  const refs = references(purpose, ids)
  const until = Date.now() + lifeSeconds * 1000
  const receipt = await encode({ secret, maxAge: lifeSeconds,
    token: { scope: 'private-stage-v1', owner, purpose, submission, ids, until } })
  // Cap outstanding private objects below one cleanup batch. Saturation
  // declines reservations only. It must not prevent finalizing a valid grant.
  // Serialize the cap with other reservations, never hold a DB lock across R2 I/O.
  const reserved = await prisma.$transaction(async db => {
    if (await db.consumerMediaStaging.count() + refs.length > 64) return false
    await db.consumerMediaStaging.createMany({
      data: refs.map(reference => ({ reference, cleanupAfter: new Date(Date.now() + 3600_000) })),
    })
    return true
  }, { isolationLevel: 'Serializable' })
  return reserved ? { ids, receipt, until } : null
}

export async function redeemUpload(form: FormData, owner: string, submission: string, purpose: Purpose) {
  const secret = keyFor(owner)
  const tickets = form.getAll(receiptField)
  if (!secret || !idPattern.test(submission) || tickets.length !== 1 || !validReceipt(tickets[0]) ||
      form.getAll('clientSubmissionId').length !== 1 || form.get('clientSubmissionId') !== submission ||
      form.getAll('expectedUserId').length !== 1 || form.get('expectedUserId') !== owner ||
      ['userImage', 'itemImage', 'glassesImage'].some(name => form.has(name))) return null
  const grant = await decode({ secret, token: tickets[0] })
  if (!grant || grant.scope !== 'private-stage-v1' || grant.owner !== owner ||
      grant.purpose !== purpose || grant.submission !== submission ||
      typeof grant.until !== 'number' || grant.until <= Date.now() ||
      grant.until > Date.now() + lifeSeconds * 1000 || !Array.isArray(grant.ids) ||
      grant.ids.length !== imageFields(purpose).length ||
      !grant.ids.every(id => typeof id === 'string' && leafPattern.test(id))) return null
  const refs = references(purpose, grant.ids)
  const pending = await prisma.consumerMediaStaging.count({
    where: { reference: { in: refs }, cleanupAfter: { gt: new Date() } },
  })
  if (pending !== refs.length) return null
  const files = await Promise.all(refs.map(async (ref, i) => {
    const kind = purpose === 'face' ? 'face' : i ? 'item' : 'user'
    const { bytes, contentType } = await readR2Media(ref, kind)
    const file = await normalizeFaceAnalysisUpload(new File([bytes], 'image', { type: contentType }))
    if (!file || file.type !== contentType) throw new Error('Invalid staged media')
    return file
  }))
  if (grant.until <= Date.now() || files.reduce((sum, file) => sum + file.size, 0) > uploadLimit) return null
  return { refs, files }
}
