/** Blob-first retention for FaceAnalysisTask, including historical public photos. */
import { prisma } from '@/lib/prisma'
import { FACE_ANALYSIS_REPLAY_WINDOW_MS } from '@/config/face-analysis-runtime'
import { logger } from '@/lib/logger'
import { isMockMode } from '@/lib/mocks'
import { resolveFaceAnalysisBlobAccessMode } from '@/lib/face-analysis-blob-access'
import { retentionBackoffMs, shouldMarkDeleteBlocked } from './backoff'
import { deleteOwnedBlob, retentionDeleteErrorMessage } from './blob-delete'
import { isOwnedBlobReference } from './blob-reference'
import { r2Key } from '@/lib/consumer-media-reference'
import { deleteR2Media } from '@/lib/consumer-r2-media'
import { queueDeletionNotice } from './deletion-notices'
import type { Prisma } from '@prisma/client'

type FaceTask = {
  id: string
  userId: string
  userImageUrl: string
  metadata: unknown
}

/** Throws on unknown nonempty URLs: never lose the only durable Blob reference. */
export async function deleteFaceAnalysisBlobFirst(task: FaceTask, notifyAt?: Date): Promise<number> {
  const metadata = (task.metadata ?? {}) as Record<string, unknown>
  const isR2 = !!r2Key(task.userImageUrl, 'face')
  if (isR2 ? metadata.mediaProvider !== 'r2'
    : metadata.mediaProvider !== undefined && metadata.mediaProvider !== 'vercel-blob') {
    throw new Error('Unknown Face Analysis media provider')
  }
  const pathname = typeof metadata.blobPathname === 'string' ? metadata.blobPathname : null
  const target = isR2 || isOwnedBlobReference(task.userImageUrl, 'face-analysis/')
    ? task.userImageUrl
    : isOwnedBlobReference(pathname, 'face-analysis/') ? pathname : null
  if (task.userImageUrl && !target) throw new Error('Unrecognized Face Analysis media; refusing record deletion')

  if (target && !isMockMode) {
    if (isR2) await deleteR2Media(target)
    else {
      const access = metadata.blobAccess === 'public' || metadata.blobAccess === 'private'
        ? metadata.blobAccess
        : resolveFaceAnalysisBlobAccessMode()
      await deleteOwnedBlob(target, access)
    }
  }
  const remove = async (db: Prisma.TransactionClient) => {
    // Erase the replay fingerprint and link atomically with the task.
    // The remaining owner/key tombstone cannot be rebound or used to replay.
    await db.faceAnalysisAdmission.updateMany({
      where: { userId: task.userId, taskId: task.id },
      data: { inputDigest: null, taskId: null },
    })
    await db.faceAnalysisTask.delete({ where: { id: task.id } })
    if (notifyAt) await queueDeletionNotice(db, task.userId, notifyAt)
  }
  await prisma.$transaction(remove)
  return target ? 1 : 0
}

export async function requestFaceAnalysisDeletion(task: FaceTask): Promise<number> {
  await prisma.faceAnalysisTask.updateMany({
    where: { id: task.id, userId: task.userId, retentionStatus: 'ACTIVE' },
    data: { retentionStatus: 'PENDING_DELETE', expiresAt: new Date() },
  })
  return deleteFaceAnalysisBlobFirst(task)
}

export type CleanupExpiredFaceAnalysisResult = {
  scanned: number
  deleted: number
  failed: number
  blockedRetried: number
  deletedUserIds: string[]
}

export async function cleanupExpiredFaceAnalysis(input?: {
  now?: Date
  limit?: number
  maxRounds?: number
  notify?: boolean
}): Promise<CleanupExpiredFaceAnalysisResult> {
  const now = input?.now ?? new Date()
  const limit = input?.limit ?? 100
  const maxRounds = input?.maxRounds ?? 3
  const result: CleanupExpiredFaceAnalysisResult = {
    scanned: 0, deleted: 0, failed: 0, blockedRetried: 0, deletedUserIds: [],
  }

  const processBatch = async (includeBlocked: boolean) => {
    const backoffBefore = new Date(now.getTime() - retentionBackoffMs(includeBlocked ? 'blocked_slow' : 'active_or_pending'))
    const tasks = await prisma.faceAnalysisTask.findMany({
      where: {
        expiresAt: { lte: now },
        retentionStatus: includeBlocked ? 'DELETE_BLOCKED' : { in: ['ACTIVE', 'PENDING_DELETE'] },
        OR: [{ lastDeleteAttemptAt: null }, { lastDeleteAttemptAt: { lte: backoffBefore } }],
      },
      orderBy: [{ expiresAt: 'asc' }, { lastDeleteAttemptAt: 'asc' }],
      take: limit,
      select: {
        id: true, userId: true, userImageUrl: true, metadata: true,
        deleteFailCount: true, retentionStatus: true,
      },
    })
    if (includeBlocked) result.blockedRetried += tasks.length
    else result.scanned += tasks.length

    for (const task of tasks) {
      const attemptedAt = new Date()
      await prisma.faceAnalysisTask.update({
        where: { id: task.id },
        data: {
          retentionStatus: task.retentionStatus === 'DELETE_BLOCKED' ? 'DELETE_BLOCKED' : 'PENDING_DELETE',
          lastDeleteAttemptAt: attemptedAt,
        },
      })
      try {
        await deleteFaceAnalysisBlobFirst(task, input?.notify ? now : undefined)
        result.deleted++
        result.deletedUserIds.push(task.userId)
      } catch (error) {
        const failCount = task.deleteFailCount + 1
        const blocked = shouldMarkDeleteBlocked(failCount)
        const message = retentionDeleteErrorMessage(error)
        await prisma.faceAnalysisTask.update({
          where: { id: task.id },
          data: {
            retentionStatus: blocked ? 'DELETE_BLOCKED' : 'PENDING_DELETE',
            deleteFailCount: failCount,
            lastDeleteAttemptAt: attemptedAt,
            lastDeleteError: message,
          },
        })
        result.failed++
        if (blocked) logger.warn('api', 'FaceAnalysisTask retention entered DELETE_BLOCKED', {
          taskId: task.id, failCount, error: message,
        })
      }
    }
    return tasks.length
  }

  for (let round = 0; round < maxRounds; round++) {
    if (await processBatch(false) === 0) break
  }
  await processBatch(true)

  // Also scrub reservations whose owner crashed before a task was published.
  // Authorization uses the same deadline even if this daily sweep runs late.
  for (let round = 0; round < maxRounds; round++) {
    const scrubbed = await prisma.faceAnalysisAdmission.updateMany({
      where: {
        inputDigest: { not: null },
        createdAt: { lte: new Date(now.getTime() - FACE_ANALYSIS_REPLAY_WINDOW_MS) },
      },
      data: { inputDigest: null, taskId: null },
      limit: 1000,
    })
    if (scrubbed.count < 1000) break
    if (round === maxRounds - 1) logger.warn('api', 'Face Analysis replay cleanup reached batch limit', { maxRounds })
  }
  return result
}
