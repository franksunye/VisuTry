import { createHmac } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { NextResponse } from 'next/server'
import { FACE_ANALYSIS_REPLAY_WINDOW_MS } from '@/config/face-analysis-runtime'
import { prisma } from '@/lib/prisma'
import { serializeFaceAnalysisTask } from '@/lib/face-analysis-service'
import type { FaceGeometryAnalysis } from '@/types/face-analysis'

const headers = { 'Cache-Control': 'private, no-store' }

function reject(code: string, status = 409) {
  return NextResponse.json({ success: false, code, error: 'Cannot start this submission.' }, { status, headers })
}

interface Submission {
  userId: string
  clientSubmissionId: string
  file: File
  geometry: FaceGeometryAnalysis | null
  canCreate: boolean
}

// A null result means the caller owns the insert or has no quota and no replay.
// The route must still enforce quota before calling the submission service.
export async function reserveOrReplaySubmission(input: Submission): Promise<Response | null> {
  const { userId, clientSubmissionId, file, geometry, canCreate } = input
  // Independent secrets take precedence. The existing auth key is never used
  // directly as a submission MAC key. Both paths derive a domain-specific key.
  const configured = process.env.FACE_ANALYSIS_IDEMPOTENCY_SECRET
  const secret = configured ?? process.env.NEXTAUTH_SECRET
  if (!secret?.trim() || (configured !== undefined && configured.length < 32)) {
    return reject('SUBMISSION_UNAVAILABLE', 503)
  }
  const mode = process.env.FACE_ANALYSIS_ADMISSION_MODE ?? 'required'
  const paused = mode !== 'required'
  const bytes = new Uint8Array(await file.arrayBuffer())
  // normalizeGeometryAnalysis returns fields in a fixed order. Do not include
  // changing quota, file names, clocks, or the server's current provider.
  const metadata = JSON.stringify(['face-submit-v1', userId, clientSubmissionId, geometry])
  const digest = (root: string) => {
    const key = createHmac('sha256', root).update('visutry/face-analysis/admission/v1').digest()
    return createHmac('sha256', key).update(metadata).update(bytes).digest('hex')
  }
  const inputDigest = digest(secret)
  const previous = process.env.FACE_ANALYSIS_IDEMPOTENCY_PREVIOUS_SECRET
  let previousDigest: string | undefined
  const key = { userId, clientSubmissionId }

  if (canCreate && !paused) {
    // PostgreSQL ON CONFLICT DO NOTHING. Only this winner can store media.
    const created = await prisma.faceAnalysisAdmission.createMany({
      data: [{ ...key, inputDigest }], skipDuplicates: true,
    })
    if (created.count === 1) return null
  }

  // Allow a racing winner to publish its task. A crash or expired deadline
  // never releases the key. Never hold a transaction across a storage call.
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await delay(50)
    const row = await prisma.faceAnalysisAdmission.findUnique({
      where: { userId_clientSubmissionId: key },
    })
    if (!row) {
      if (paused) return reject('SUBMISSION_PAUSED', 503)
      return canCreate ? reject('SUBMISSION_UNKNOWN') : null
    }
    const age = Date.now() - row.createdAt.getTime()
    if (!row.inputDigest || age >= FACE_ANALYSIS_REPLAY_WINDOW_MS) return reject('SUBMISSION_UNKNOWN')
    if (row.inputDigest !== inputDigest) {
      if (previous && !previousDigest) previousDigest = digest(previous)
      if (row.inputDigest !== previousDigest) return reject('SUBMISSION_CONFLICT')
    }
    const stale = age > 300_000
    if (!row.taskId) {
      if (stale) return reject('SUBMISSION_UNKNOWN')
      continue
    }
    const task = await prisma.faceAnalysisTask.findFirst({
      where: { id: row.taskId, userId, retentionStatus: 'ACTIVE', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    })
    if (!task) return reject('SUBMISSION_UNKNOWN')
    if (task.status === 'FAILED') return reject('SUBMISSION_FAILED')
    const completed = task.status === 'COMPLETED'
    if (!completed && (task.status !== 'PROCESSING' || stale)) return reject('SUBMISSION_UNKNOWN')
    const safe = serializeFaceAnalysisTask(task)
    return NextResponse.json({
      success: true,
      data: { taskId: safe.id, status: safe.status, task: safe },
    }, { status: completed ? 200 : 202, headers })
  }
  return reject('SUBMISSION_PENDING', 425)
}
