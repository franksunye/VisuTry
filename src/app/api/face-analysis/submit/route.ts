import { NextRequest, NextResponse } from 'next/server'
import { waitUntil } from '@vercel/functions'
import { requireAuthWithUser } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { getRequestContext, getRequestLanguageContext, logger } from '@/lib/logger'
import { checkUserQuota, getNextQuotaSource } from '@/lib/quota'
import { serializeFaceAnalysisTask, submitFaceAnalysis } from '@/lib/face-analysis-service'
import { normalizeFaceAnalysisUpload } from '@/lib/face-analysis-upload'
import { normalizeGeometryAnalysis } from '@/lib/face-landmark-metrics'
import { isValidLocale } from '@/i18n'
import { withFunctionObservation } from '@/lib/function-observability'
import { FACE_ANALYSIS_REQUEST_BUDGET_MS } from '@/config/face-analysis-runtime'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

async function postHandler(request: NextRequest) {
  // Count auth, upload parsing, and task setup against the same AI deadline.
  // The remaining function time is reserved for persistence and quota handling.
  const deadlineAt = Date.now() + FACE_ANALYSIS_REQUEST_BUDGET_MS
  const ctx = getRequestContext(request)
  const languageContext = getRequestLanguageContext(request)
  try {
    const auth = await requireAuthWithUser()
    if (!auth.ok) return auth.response
    const user = auth.user

    // An older cached page cannot recover a 202 task by polling. Reject it
    // before uploads or task creation so a retry cannot dispatch paid AI work.
    if (request.headers.get('x-visutry-face-analysis-protocol') !== 'async-v1') {
      return NextResponse.json({
        success: false,
        code: 'CLIENT_UPDATE_REQUIRED',
        error: 'Please refresh this page before starting a new analysis.',
      }, { status: 409, headers: { 'Cache-Control': 'private, no-store' } })
    }

    const quotaCheck = checkUserQuota(user)
    if (!quotaCheck.allowed) {
      logger.warn('face-analysis', 'Face analysis quota denied', {
        userId: user.id,
        reason: quotaCheck.reason,
      }, ctx)
      return NextResponse.json({ success: false, error: quotaCheck.reason }, { status: 403 })
    }

    const quotaSource = getNextQuotaSource(user)
    if (!quotaSource) {
      logger.warn('face-analysis', 'Face analysis quota denied', {
        userId: user.id,
        reason: 'No remaining quota',
      }, ctx)
      return NextResponse.json({ success: false, error: 'No remaining quota' }, { status: 403 })
    }

    const formData = await request.formData()
    const rawUserImage = formData.get('userImage')
    const clientSubmissionId = (formData.get('clientSubmissionId') as string) || undefined
    const rawSiteLocale = formData.get('siteLocale')
    const siteLocale = typeof rawSiteLocale === 'string' && isValidLocale(rawSiteLocale)
      ? rawSiteLocale
      : undefined
    const rawGeometry = formData.get('geometryAnalysis')
    const geometry = typeof rawGeometry === 'string'
      ? normalizeGeometryAnalysis(safeParseJson(rawGeometry))
      : null

    if (!rawUserImage) {
      return NextResponse.json(
        { success: false, error: 'User image is required' },
        { status: 400 }
      )
    }

    const userImageFile = await normalizeFaceAnalysisUpload(rawUserImage)
    if (!userImageFile) {
      return NextResponse.json({
        success: false,
        code: 'INVALID_IMAGE_UPLOAD',
        error: 'Please upload a non-empty JPEG, PNG or WebP image.',
      }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } })
    }

    logger.info('face-analysis', 'Submit request received', {
      userId: user.id,
      clientSubmissionId,
      fileName: userImageFile.name,
      fileSize: userImageFile.size,
      geometryStatus: geometry?.status,
      geometryQuality: geometry?.qualityScore,
      ...(siteLocale ? { site_locale: siteLocale } : {}),
    }, languageContext)

    let respond!: (response: Response) => void
    const responsePromise = new Promise<Response>((resolve) => { respond = resolve })

    // Acknowledge the persisted task before waiting on the AI. This keeps CDN
    // request timeouts independent of provider latency. waitUntil holds this
    // one operation alive after the 202 response; GET polling only reads it.
    const workPromise = (async () => {
      try {
        const result = await submitFaceAnalysis(user, userImageFile, {
          clientSubmissionId,
          reportUnlocked: quotaSource !== 'free_trial',
          geometry,
          deadlineAt,
          quotaContext: ctx,
          onTaskCreated: (task) => {
            respond(NextResponse.json({
              success: true,
              data: { taskId: task.id, status: 'processing', task },
            }, { status: 202, headers: { 'Cache-Control': 'private, no-store' } }))
          },
        })

        // Result persistence and quota settlement already committed atomically.
        // Never debit again here: polling may already observe this completion.
        const quotaConsumed = result.quotaConsumed
        if (result.status === 'completed') {
          try {
            logger.info('face-analysis', quotaConsumed
              ? 'Face analysis submit completed'
              : 'Face analysis completed without quota deduction', {
              userId: user.id,
              taskId: result.taskId,
              quotaSource: result.quotaSource,
              resultStatus: result.analysisSource,
              usageSettled: quotaConsumed,
              reportUnlocked: result.reportUnlocked,
              detectedShape: result.basicResult?.faceShape,
              ...(siteLocale ? { site_locale: siteLocale } : {}),
            }, languageContext)
          } catch { /* A logging failure cannot undo an already-settled report. */ }
        }

        const task = await prisma.faceAnalysisTask.findUnique({ where: { id: result.taskId } })

        // Fast synchronous callers and test adapters can complete without the
        // creation callback. Once 202 was sent this resolve is intentionally inert.
        respond(NextResponse.json({
          success: true,
          data: {
            ...result,
            quotaConsumed,
            task: task ? serializeFaceAnalysisTask(task) : undefined,
          },
        }))
      } catch (error) {
        try {
          logger.error('face-analysis', 'Submit API error', error as Error, {
            userId: user.id,
            clientSubmissionId,
          }, ctx)
        } catch { /* Always settle the response and background work Promise. */ }
        // Service failures after task admission are persisted as FAILED and
        // observed by polling. Before admission preserve the normal HTTP error.
        respond(NextResponse.json({
          success: false,
          error: error instanceof Error ? error.message : 'Internal server error',
        }, { status: 500 }))
      }
    })()
    waitUntil(workPromise)
    return responsePromise
  } catch (error) {
    logger.error('face-analysis', 'Submit API error', error as Error, ctx)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    )
  }
}

function safeParseJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export const POST = withFunctionObservation('api.consumer.face_analysis.submit', 'consumer', postHandler)
