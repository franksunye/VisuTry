import { faceAnalysisPhotoPath } from './tryon-edge-read'
import { put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'
import { consumerMediaWriteProvider, r2Reference, requirePrivateConsumerBlob } from '@/lib/consumer-media-reference'
import { writeR2Media } from '@/lib/consumer-r2-media'
import { commitConsumerMedia, trackConsumerMedia } from '@/lib/consumer-media-staging'
import { loadFaceAnalysisSourcePhoto } from '@/lib/face-analysis-source-photo'
import { Prisma, TaskStatus, User } from '@prisma/client'
import { calculateExpiresAt } from '@/config/retention'
import { FACE_ANALYSIS_MODEL } from '@/config/face-analysis'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { buildFaceAnalysisPrompt } from '@/lib/prompts/face-analysis-prompt'
import { analyzeFaceWithGrsAi } from '@/lib/grsai-face-analysis'
import { analyzeFaceWithKie, KIE_FACE_ANALYSIS_MODEL } from '@/lib/kie-face-analysis'
import { describeFaceAnalysisFailure, FaceAnalysisError } from '@/lib/face-analysis-errors'
import { completeFaceAnalysisTask, type QuotaSource } from '@/lib/quota'
import { selectFaceAnalysisProvider } from '@/lib/generation/ai-provider-routing'
import { normalizeGeometryAnalysis } from '@/lib/face-landmark-metrics'
import { getFaceAnalysisBlobOptions } from '@/lib/face-analysis-blob-access'
import {
  buildAlgorithmOnlyFaceAnalysis,
  buildBasicResult,
  buildFullResult,
  buildLockedTeaser,
  parseFaceAnalysisContent,
} from '@/lib/face-analysis-parser'
import {
  FaceAnalysisBasicResult,
  FaceAnalysisFullResult,
  FaceGeometryAnalysis,
  FaceAnalysisTaskResponse,
} from '@/types/face-analysis'

export interface FaceAnalysisSubmitResult {
  taskId: string
  status: 'completed' | 'failed'
  serviceType: string
  analysisSource: 'ai-assisted' | 'algorithm-only'
  quotaConsumed: boolean
  quotaSource: QuotaSource | null
  basicResult?: FaceAnalysisBasicResult
  fullResult?: FaceAnalysisFullResult
  reportUnlocked?: boolean
  error?: string
}

export function serializeFaceAnalysisTask(
  task: {
    id: string
    status: TaskStatus
    userImageUrl: string
    expiresAt?: Date | null
    detectedShape: string | null
    confidence: number | null
    basicResult: unknown
    fullResult: unknown
    reportUnlocked: boolean
    errorMessage: string | null
    createdAt: Date
  },
  options?: { isNewCompletion?: boolean }
): FaceAnalysisTaskResponse {
  const fullResult = task.fullResult as FaceAnalysisFullResult | null
  const photoExpired = task.reportUnlocked && (!task.userImageUrl || (!!task.expiresAt && task.expiresAt.getTime() <= Date.now()))
  const isCompleted = task.status === TaskStatus.COMPLETED
  const lockedTeaser =
    isCompleted && !task.reportUnlocked && fullResult
      ? buildLockedTeaser(fullResult)
      : null

  return {
    id: task.id,
    status: task.status.toLowerCase(),
    ...(photoExpired ? { photoExpired: true } : {}),
    userImageUrl: task.reportUnlocked && !photoExpired
      ? faceAnalysisPhotoPath(task.id, task.userImageUrl)
      : '',
    detectedShape: task.detectedShape,
    confidence: task.confidence,
    basicResult: task.basicResult as FaceAnalysisBasicResult | null,
    fullResult: task.reportUnlocked ? fullResult : null,
    lockedTeaser,
    reportUnlocked: task.reportUnlocked,
    errorMessage: task.errorMessage,
    createdAt: task.createdAt.toISOString(),
    progress: isCompleted ? 100 : 0,
    isNewCompletion: options?.isNewCompletion,
  }
}

export async function submitFaceAnalysis(
  user: User,
  userImageFile: File,
  options?: {
    clientSubmissionId?: string
    stagedSource?: string
    reportUnlocked?: boolean
    geometry?: FaceGeometryAnalysis | null
    deadlineAt?: number
    onTaskCreated?: (task: FaceAnalysisTaskResponse) => void
    quotaContext?: unknown
  }
): Promise<FaceAnalysisSubmitResult> {
  const startTime = Date.now()
  // Pin the provider before storing any task or dispatching media. A later
  // operator switch must never reroute this already-created analysis task.
  const provider = selectFaceAnalysisProvider()
  const serviceType = provider === 'kie' ? 'kie-face-chat' : 'grsai-face-chat'
  const model = provider === 'kie' ? KIE_FACE_ANALYSIS_MODEL : FACE_ANALYSIS_MODEL
  const geometry = normalizeGeometryAnalysis(options?.geometry)
  const baseMetadata = {
    serviceType,
    provider,
    model,
    clientSubmissionId: options?.clientSubmissionId,
    originalFileName: userImageFile.name,
    geometry,
  }
  const prompt = buildFaceAnalysisPrompt(geometry)
  const sourceRef = options?.stagedSource ?? (consumerMediaWriteProvider(user.id) === 'r2'
    ? r2Reference(`face-analysis/${randomUUID()}`) : null)
  let userImageUrl: string
  let photoMetadata: Record<string, string>
  if (sourceRef) {
    if (!options?.stagedSource) {
      await trackConsumerMedia([sourceRef])
      await writeR2Media(sourceRef, userImageFile, 'face')
    }
    userImageUrl = sourceRef
    photoMetadata = { mediaProvider: 'r2' }
  } else {
    const blobOptions = requirePrivateConsumerBlob(getFaceAnalysisBlobOptions())
    const blob = await put(`face-analysis/${user.id}/${Date.now()}-${userImageFile.name}`, userImageFile, blobOptions)
    userImageUrl = blob.url
    photoMetadata = { mediaProvider: 'vercel-blob', blobAccess: blobOptions.access, blobPathname: blob.pathname }
  }

  const createTask = (db: Prisma.TransactionClient) => db.faceAnalysisTask.create({
    data: {
      userId: user.id,
      userImageUrl,
      status: TaskStatus.PROCESSING,
      prompt,
      expiresAt: calculateExpiresAt(user),
      metadata: toJsonSafe({ ...baseMetadata, ...photoMetadata }) as Prisma.InputJsonValue,
    },
  })
  const clientSubmissionId = options?.clientSubmissionId
  const publishTask = async (db: Prisma.TransactionClient) => {
    const task = await createTask(db)
    if (clientSubmissionId) {
      // Publishing the task is also the irreversible dispatch fence. A crash
      // between commit and the provider call must never authorize a second POST.
      const bound = await db.faceAnalysisAdmission.updateMany({
        where: { userId: user.id, clientSubmissionId, taskId: null, inputDigest: { not: null } },
        data: { taskId: task.id },
      })
      if (bound.count !== 1) throw new Error('Submission ownership unavailable')
    }
    return task
  }
  const task = sourceRef
    ? await commitConsumerMedia([sourceRef], publishTask)
    : clientSubmissionId ? await prisma.$transaction(publishTask) : await createTask(prisma)

  try {
    // Only acknowledge a durable, user-owned task. The original provider call
    // continues once in the request's background work; polling never resubmits it.
    options?.onTaskCreated?.(serializeFaceAnalysisTask(task))

    // Inline data URI (same as try-on GrsAi). Blob URL forces GrsAi to fetch Vercel
    // storage and often hangs until the socket closes (~60s+).
    const imageBuffer = Buffer.from(await userImageFile.arrayBuffer())
    const imageMime = userImageFile.type || 'image/jpeg'
    const imageDataUri = `data:${imageMime};base64,${imageBuffer.toString('base64')}`

    let aiResult: ReturnType<typeof parseFaceAnalysisContent>
    let analysisSource: 'ai-assisted' | 'algorithm-only' = 'ai-assisted'
    let failureDetails: ReturnType<typeof describeFaceAnalysisFailure> | undefined
    const providerStartedAt = Date.now()
    try {
      const rawContent = provider === 'kie'
        ? await analyzeFaceWithKie(imageDataUri, prompt, {
          deadlineAt: options?.deadlineAt,
          taskId: task.id,
          userId: user.id,
        })
        : await analyzeFaceWithGrsAi(imageDataUri, prompt)
      try {
        aiResult = parseFaceAnalysisContent(rawContent)
      } catch {
        // Valid transport JSON can still contain unusable analysis content.
        // Preserve that distinction without logging the photograph or AI text.
        throw new FaceAnalysisError('AI response was not valid analysis JSON', {
          failureReason: 'content_parse',
          errorType: 'SyntaxError',
        })
      }
    } catch (providerError) {
      // This is the only fallback boundary: never hide Blob or database failures.
      // Do not retry an ambiguous provider submission (cost / duplicate safety).
      const measuredResult = buildAlgorithmOnlyFaceAnalysis(geometry)
      if (!measuredResult) throw providerError
      aiResult = measuredResult
      analysisSource = 'algorithm-only'
      failureDetails = describeFaceAnalysisFailure(providerError)
      logger.warn('face-analysis-service', 'AI result unavailable; completed with landmark-only analysis', {
        taskId: task.id,
        userId: user.id,
        provider,
        model,
        geometryQuality: geometry?.qualityScore,
        resultStatus: 'algorithm-only',
        durationMs: Date.now() - providerStartedAt,
        ...failureDetails,
        ...('providerCode' in failureDetails ? { code: failureDetails.providerCode } : {}),
      })
    }
    const basicResult = buildBasicResult(aiResult, geometry, analysisSource)
    const fullResult = buildFullResult(aiResult, geometry, analysisSource)
    const basicResultJson = toJsonSafe(basicResult)
    const fullResultJson = toJsonSafe(fullResult)

    const reportUnlocked = options?.reportUnlocked ?? false
    const completionMetadata = toJsonSafe({
      serviceType,
      provider,
      model,
      clientSubmissionId: options?.clientSubmissionId,
      completionTimeMs: Date.now() - startTime,
      analysisSource,
      ...(failureDetails ? { aiFailure: failureDetails } : {}),
      geometry,
      ...photoMetadata,
    }) as Prisma.InputJsonObject

    const completion = await completeFaceAnalysisTask({
      taskId: task.id,
      userId: user.id,
      analysisSource,
      detectedShape: aiResult.faceShape,
      confidence: aiResult.confidence,
      basicResult: basicResultJson as unknown as Prisma.InputJsonValue,
      fullResult: fullResultJson as unknown as Prisma.InputJsonValue,
      reportUnlocked,
      metadata: completionMetadata,
    }, options?.quotaContext)

    try {
      logger.info('face-analysis-service', 'Face analysis task completed', {
        taskId: task.id,
        userId: user.id,
        detectedShape: completion.task.detectedShape,
        confidence: completion.task.confidence,
        provider,
        model,
        resultStatus: completion.analysisSource,
        quotaSource: completion.quotaSource,
        usageSettled: completion.quotaConsumed,
        reportUnlocked: completion.task.reportUnlocked,
        completionTimeMs: Date.now() - startTime,
      })
    } catch { /* Logging must not invalidate an atomically completed report. */ }

    return {
      taskId: task.id,
      status: 'completed',
      serviceType,
      analysisSource: completion.analysisSource,
      quotaConsumed: completion.quotaConsumed,
      quotaSource: completion.quotaSource,
      basicResult: completion.task.basicResult as unknown as FaceAnalysisBasicResult,
      fullResult: completion.task.reportUnlocked
        ? completion.task.fullResult as unknown as FaceAnalysisFullResult
        : undefined,
      reportUnlocked: completion.task.reportUnlocked,
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Analysis failed'
    try {
      logger.error('face-analysis-service', 'Analysis failed', error as Error, {
        taskId: task.id,
        userId: user.id,
        provider,
        model,
        status: 'FAILED',
        ...describeFaceAnalysisFailure(error, 'task_failure'),
      })
    } catch { /* Preserve the durable terminal state even if logging fails. */ }

    await prisma.faceAnalysisTask.updateMany({
      where: { id: task.id, userId: user.id, status: TaskStatus.PROCESSING },
      data: {
        status: TaskStatus.FAILED,
        errorMessage,
      },
    })

    throw error
  }
}

export async function getFaceAnalysisResult(
  taskId: string
): Promise<FaceAnalysisTaskResponse> {
  const task = await prisma.faceAnalysisTask.findUnique({ where: { id: taskId } })
  if (!task) {
    throw new Error('Task not found')
  }
  return serializeFaceAnalysisTask(task)
}

export async function getFaceAnalysisTaskForUser(
  taskId: string,
  userId: string
): Promise<FaceAnalysisTaskResponse | null> {
  const task = await prisma.faceAnalysisTask.findFirst({
    where: { id: taskId, userId },
  })
  if (!task) return null
  return serializeFaceAnalysisTask(task)
}

export async function readFaceAnalysisUserImageFile(input: {
  taskId: string
  userImageUrl: string
  metadata: unknown
}): Promise<File> {
  const { bytes, contentType } = await loadFaceAnalysisSourcePhoto(input)
  const extension = contentType.split('/')[1] || 'jpg'
  return new File([bytes], `face-analysis-${input.taskId}.${extension}`, {
    type: contentType,
  })
}

export async function unlockFaceAnalysisReport(taskId: string, userId: string): Promise<boolean> {
  const result = await prisma.faceAnalysisTask.updateMany({
    where: { id: taskId, userId },
    data: { reportUnlocked: true },
  })
  return result.count > 0
}

function toJsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
