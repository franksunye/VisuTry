import { reserveOrReplaySubmission } from '@/lib/face-analysis-admission'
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
import { observeUploadSizes, withOriginBodyObservation } from '@/lib/origin-body-observation'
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
    // Pre-admission servers accept only async-v1. A keyed client must never
    // dispatch through an older writer during rollout or rollback.
    const protocol = request.headers.get('x-visutry-face-analysis-protocol')
    if (protocol !== 'async-v1' && protocol !== 'async-v1-keyed') {
      return NextResponse.json({
        success: false,
        code: 'CLIENT_UPDATE_REQUIRED',
        error: 'Please refresh this page before starting a new analysis.',
      }, { status: 409, headers: { 'Cache-Control': 'private, no-store' } })
    }

    const formData = await request.formData()
    observeUploadSizes(request, formData)
    let rawUserImage = formData.get('userImage')
    const owners = formData.getAll('expectedUserId')
    if ((protocol === 'async-v1-keyed' && owners.length !== 1) || owners.length > 1 || (owners.length === 1 && owners[0] !== user.id)) {
      return NextResponse.json({
        success: false,
        code: 'SUBMISSION_OWNER_CHANGED',
        error: 'Your account changed. Switch back to the original account to continue.',
      }, { status: 409, headers: { 'Cache-Control': 'private, no-store' } })
    }
    const keys = formData.getAll('clientSubmissionId')
    const clientSubmissionId = keys[0]
    if (!keys.length) {
      return NextResponse.json({
        success: false,
        code: 'CLIENT_UPDATE_REQUIRED',
        error: 'Please refresh this page before starting a new analysis.',
      }, { status: 409, headers: { 'Cache-Control': 'private, no-store' } })
    }
    if (keys.length !== 1 || typeof clientSubmissionId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(clientSubmissionId)) {
      return NextResponse.json({ success: false, code: 'INVALID_SUBMISSION_ID' }, { status: 400 })
    }
    let stagedSource: string | undefined
    if (formData.get('privateUploadReceipt') != null) {
      const { redeemUpload } = await import('@/lib/private-upload-server')
      const staged = protocol === 'async-v1-keyed'
        ? await redeemUpload(formData, user.id, clientSubmissionId, 'face').catch(() => null) : null
      if (!staged) return NextResponse.json({ success: false, code: 'INVALID_STAGED_MEDIA' },
        { status: 409, headers: { 'Cache-Control': 'private, no-store' } })
      rawUserImage = staged.files[0]
      stagedSource = staged.refs[0]
    }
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

    const quotaCheck = checkUserQuota(user)
    const quotaSource = quotaCheck.allowed ? getNextQuotaSource(user) : null
    try {
      const replay = await reserveOrReplaySubmission({
        userId: user.id, clientSubmissionId, file: userImageFile, geometry, canCreate: Boolean(quotaSource),
      })
      if (replay) return replay
    } catch {
      // A lost acknowledgement of the durable insert is ambiguous. Fail closed.
      return NextResponse.json({ success: false, code: 'SUBMISSION_UNKNOWN' }, {
        status: 503, headers: { 'Cache-Control': 'private, no-store' },
      })
    }
    if (!quotaSource) {
      return NextResponse.json({ success: false, error: quotaCheck.reason || 'No remaining quota' }, { status: 403 })
    }

    logger.info('face-analysis', 'Submit request received', {
      userId: user.id,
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
          ...(stagedSource ? { stagedSource } : {}),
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
          logger.error('face-analysis', 'Submit API error', new Error('Submission unavailable'), {
            userId: user.id,
          }, ctx)
        } catch { /* Always settle the response and background work Promise. */ }
        // Task creation may have committed even if its acknowledgement was lost.
        respond(NextResponse.json({ success: false, code: 'SUBMISSION_UNKNOWN' }, {
          status: 500, headers: { 'Cache-Control': 'private, no-store' },
        }))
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

export const POST = withFunctionObservation('api.consumer.face_analysis.submit', 'consumer',
  withOriginBodyObservation('/api/face-analysis/submit', postHandler))
