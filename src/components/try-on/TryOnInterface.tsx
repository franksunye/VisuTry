"use client"

import { useState, useEffect, useRef } from "react"
import { tryOnText } from './try-on-text'
import { stageIfEnabled } from '@/lib/private-upload-client'
import { useSession } from "next-auth/react"
import { useParams, useSearchParams } from "next/navigation"
import { StudioAdvisor, StudioBar, StudioPortrait, StudioResult, photoTips } from "./Studio"
import studio from "./Studio.module.css"
import { ImageUpload } from "@/components/upload/ImageUpload"
import { ResultDisplay } from "@/components/try-on/ResultDisplay"
import { LoadingState } from "@/components/try-on/LoadingState"
import { EmptyState } from "@/components/try-on/EmptyState"
import { FaceAnalysisNudge } from "@/components/try-on/FaceAnalysisNudge"
import { Sparkles, ArrowRight, User, Glasses, AlertCircle, X, Shirt, Footprints, Watch } from "lucide-react"
import Link from "next/link"
import { analytics } from "@/lib/analytics"
import { TryOnType, getTryOnConfig } from "@/config/try-on-types"
import { logger } from "@/lib/logger"
import { cn } from "@/utils/cn"
import { localizedPath } from "@/lib/localized-path"
import { useQuota } from "@/hooks/useQuota"
import { useTryOnTaskPolling } from "@/hooks/useTryOnTaskPolling"
import { consumeFaceAnalysisPhotoHandoff } from "@/lib/face-analysis-photo-handoff"
import { getOrCreateConsumerSubmission } from "@/lib/try-on/consumer-replay-key"

interface ErrorState {
  message: string
  type: 'quota' | 'processing' | 'generic'
  statusCode?: number
}

interface RecoverableTryOnTask {
  taskId: string
  status: string
  createdAt: string
  serviceType?: string
  isAsync?: boolean
  requiresReconciliation?: boolean
}

interface TryOnInterfaceProps {
  type?: TryOnType // Optional for backward compatibility, defaults to GLASSES
}

export function TryOnInterface({ type = 'GLASSES' }: TryOnInterfaceProps) {
  const config = getTryOnConfig(type)
  const params = useParams()
  const searchParams = useSearchParams()
  const locale = (params.locale as string) || 'en'
  const t = tryOnText(locale)
  const { data: session, status: sessionStatus, update } = useSession()
  const quota = useQuota()
  const [userImage, setUserImage] = useState<{ file: File; preview: string } | null>(null)
  const [itemImage, setItemImage] = useState<{ file: File; preview: string } | null>(null)
  const [preparingPhoto, setPreparingPhoto] = useState(false)
  const [preparingItem, setPreparingItem] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<{ imageUrl: string; taskId: string } | null>(null)
  const [currentStep, setCurrentStep] = useState<"upload" | "select" | "process" | "result">("upload")
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null)
  const [olderUnconfirmedTasks, setOlderUnconfirmedTasks] = useState<RecoverableTryOnTask[]>([])
  const [isFaceNudgeDismissed, setIsFaceNudgeDismissed] = useState(false)

  // Get the appropriate icon for the item type
  const getItemIcon = () => {
    switch (type) {
      case 'GLASSES':
        return <Glasses className="w-4 h-4" />
      case 'OUTFIT':
        return <Shirt className="w-4 h-4" />
      case 'SHOES':
        return <Footprints className="w-4 h-4" />
      case 'ACCESSORIES':
        return <Watch className="w-4 h-4" />
      default:
        return <Glasses className="w-4 h-4" />
    }
  }
  const [processingMessage, setProcessingMessage] = useState(`AI is processing your ${config.name.toLowerCase()} try-on request...`)
  const [error, setError] = useState<ErrorState | null>(null)
  const submissionAttemptRef = useRef<ReturnType<typeof getOrCreateConsumerSubmission> | null>(null)
  const submissionOwnerRef = useRef<string | null>(null)
  const submitInFlightRef = useRef(false)
  const tryOnStartedAtRef = useRef<number | null>(null)
  // The browser handoff is consumed once. Reuse the same read if Strict Mode
  // replays this effect before IndexedDB resolves.
  const photoRead = useRef<{ id: string; promise: ReturnType<typeof consumeFaceAnalysisPhotoHandoff> } | null>(null)
  const handledPhotoHandoffRef = useRef<string | null>(null)
  const resultPanel = useRef<HTMLDivElement>(null)
  const localizedResult = locale !== "en" && type === "GLASSES" && result
  useEffect(() => {
    if (!localizedResult || window.innerWidth >= 1024) return
    resultPanel.current?.scrollIntoView?.({ block: 'center' })
  }, [localizedResult])

  const handoffPreviewUrlRef = useRef<string | null>(null)

  const fileMeta = (file: File) => ({
    name: file.name,
    size: file.size,
    type: file.type,
    lastModified: file.lastModified
  })

  const toHex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')

  const hashFileSha256 = async (file: File): Promise<string | null> => {
    try {
      if (!globalThis.crypto?.subtle) return null
      const digest = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer())
      return toHex(digest)
    } catch {
      return null
    }
  }

  // Get quota info from session
  const remainingTrials = session?.user?.remainingTrials ?? 0
  const hasQuota = remainingTrials > 0
  const isGlassesTryOn = type === 'GLASSES'
  const faceAnalysisHref = localizedPath(locale, '/face-analysis')
  const pricingHref = localizedPath(locale, '/pricing')

  useTryOnTaskPolling({
    taskId: currentTaskId,
    enabled: isProcessing,
    onCompleted: (task) => {
      if (!currentTaskId || !task.resultImageUrl) return
      const processingTime = tryOnStartedAtRef.current
        ? Date.now() - tryOnStartedAtRef.current
        : 0
      tryOnStartedAtRef.current = null
      analytics.trackTryOnComplete(quota.userType, processingTime, true, type)
      setResult({ imageUrl: task.resultImageUrl, taskId: currentTaskId })
      setCurrentStep("result")
      setIsProcessing(false)
      setCurrentTaskId(null)
      setOlderUnconfirmedTasks((tasks) => tasks.filter((pending) => pending.taskId !== currentTaskId))
      submissionAttemptRef.current = null

      console.log('✅ Try-on completed: Refreshing session to update usage count...')
      logger.info('general', 'Try-on completed, refreshing session')
      update().catch((error) => {
        const err = error instanceof Error ? error : new Error(String(error))
        console.error('❌ Failed to refresh session after try-on:', error)
        logger.error('general', 'Failed to refresh session after try-on', err)
      })
    },
    onFailed: (task) => {
      const processingTime = tryOnStartedAtRef.current
        ? Date.now() - tryOnStartedAtRef.current
        : 0
      tryOnStartedAtRef.current = null
      analytics.trackTryOnComplete(quota.userType, processingTime, false, type)
      setError({
        message: task.error || task.errorMessage || "Processing failed, please try again",
        type: 'generic'
      })
      setCurrentStep("select")
      setIsProcessing(false)
      setCurrentTaskId(null)
      setOlderUnconfirmedTasks((tasks) => tasks.filter((pending) => pending.taskId !== currentTaskId))
      submissionAttemptRef.current = null
    },
    onProgress: (task) => {
      if (task.progress !== undefined) {
        setProcessingMessage(`Processing... ${task.progress}%`)
      }
    },
    onTimeout: () => {
      // A polling deadline does not prove that GrsAi rejected or failed the task.
      // Keep its ID so the CTA resumes polling rather than creating a paid POST.
      setIsProcessing(false)
      setCurrentStep("select")
      setError({
        message: "We could not confirm your Try-On result yet. Your request may still be processing. Use Check Existing Try-On to continue safely; no new generation will be started.",
        type: 'processing'
      })
    },
    onError: (error) => {
      const err = error instanceof Error ? error : new Error(String(error))
      console.error("Failed to check task status:", error)
      logger.error('general', 'Failed to check task status', err)
    },
  })

  // Restore recent processing tasks and surface older ambiguous submissions.
  // An UNKNOWN dispatch cannot be recovered by a fresh provider POST.
  useEffect(() => {
    if (sessionStatus !== 'authenticated' || result || isProcessing || currentTaskId ||
        submitInFlightRef.current) return

    const controller = new AbortController()
    const checkPendingTasks = async () => {
      try {
        const response = await fetch(`/api/try-on/pending-tasks?type=${encodeURIComponent(type)}`, {
          signal: controller.signal,
        })
        if (!response.ok) return

        const payload: unknown = await response.json()
        if (!Array.isArray(payload) || controller.signal.aborted) return
        const tasks = payload.filter((task): task is RecoverableTryOnTask =>
          Boolean(task && typeof task === 'object' && typeof task.taskId === 'string'))
        setOlderUnconfirmedTasks(tasks.filter((task) => task.requiresReconciliation).slice(0, 5))

        // Preserve existing auto-resume for normal recent tasks. Older unknown
        // acceptance must be visible to the user, but never silently retried.
        const recentTask = tasks.find((task) => !task.requiresReconciliation)
        if (!recentTask || controller.signal.aborted) return

        setCurrentTaskId(recentTask.taskId)
        setIsProcessing(true)
        setCurrentStep('process')
        setProcessingMessage(recentTask.serviceType === 'gemini'
          ? 'Resuming AI processing... (~15-30s)'
          : 'Resuming high-quality processing... (~2-3 mins)')
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Failed to check pending tasks:', error)
        }
      }
    }

    void checkPendingTasks()
    return () => controller.abort()
  }, [sessionStatus, type, result, isProcessing, currentTaskId])

  useEffect(() => {
    if (sessionStatus !== 'authenticated') return

    const source = searchParams.get('source')
    const handoffId = searchParams.get('photoHandoff')
    if (source !== 'free-face-shape-detector' || !handoffId) return
    if (handledPhotoHandoffRef.current === handoffId) return
    if (photoRead.current?.id !== handoffId) {
      photoRead.current = { id: handoffId, promise: consumeFaceAnalysisPhotoHandoff(handoffId) }
    }

    let cancelled = false
    photoRead.current.promise
      .then((file) => {
        if (cancelled || !file || handledPhotoHandoffRef.current === handoffId) return
        handledPhotoHandoffRef.current = handoffId

        const preview = URL.createObjectURL(file)
        handoffPreviewUrlRef.current = preview
        submissionAttemptRef.current = null
        setCurrentTaskId(null)
        setUserImage({ file, preview })
        setCurrentStep('select')
        setError(null)
        analytics.trackCustomEvent('try_on_photo_handoff_restored', {
          source: 'free_face_shape_detector',
          destination: 'virtual_try_on',
          ...(searchParams.get('faceShape')
            ? { face_shape: searchParams.get('faceShape') }
            : {}),
        })
      })
      .catch(() => {
        // Private browsing and browser storage policies may make the handoff unavailable.
        // The standard upload control remains the safe fallback.
      })
      .finally(() => {
        if (cancelled) return
        const nextUrl = new URL(window.location.href)
        if (nextUrl.searchParams.get('photoHandoff') === handoffId) {
          nextUrl.searchParams.delete('photoHandoff')
          window.history.replaceState(null, '', nextUrl.toString())
        }
      })

    return () => {
      cancelled = true
    }
  }, [searchParams, sessionStatus])

  useEffect(() => {
    return () => {
      if (handoffPreviewUrlRef.current) URL.revokeObjectURL(handoffPreviewUrlRef.current)
    }
  }, [])

  const handleUserImageSelect = (file: File, preview: string) => {
    if (localizedResult) handleTryAgain()
    handledPhotoHandoffRef.current = searchParams.get("photoHandoff")
    submissionAttemptRef.current = null
    setCurrentTaskId(null)
    setUserImage({ file, preview })
    if (currentStep === "upload") {
      setCurrentStep("select")
    }
  }

  const handleUserImageRemove = () => {
    if (localizedResult) handleTryAgain()
    submissionAttemptRef.current = null
    setCurrentTaskId(null)
    setUserImage(null)
    setCurrentStep("upload")
  }

  const handleItemImageSelect = (file: File, preview: string) => {
    if (localizedResult) handleTryAgain()
    submissionAttemptRef.current = null
    setCurrentTaskId(null)
    setItemImage({ file, preview })
  }

  const handleItemImageRemove = () => {
    if (localizedResult) handleTryAgain()
    submissionAttemptRef.current = null
    setCurrentTaskId(null)
    setItemImage(null)
  }

  const handleStartTryOn = async () => {
    if (submitInFlightRef.current || isProcessing || localizedResult) return

    if (currentTaskId) {
      // A timed-out/recovered task already exists. Never issue a fresh POST.
      setError(null)
      setCurrentStep("process")
      setProcessingMessage("Checking your existing Try-On; no new generation is being started.")
      setIsProcessing(true)
      return
    }

    if (!userImage || !itemImage) return

    const attempt = getOrCreateConsumerSubmission(
      submissionAttemptRef.current,
      { type, userImageFile: userImage.file, itemImageFile: itemImage.file },
      () => `tryon-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    )
    const clientSubmissionId = attempt.clientSubmissionId
    const sameMetadata =
      userImage.file.name === itemImage.file.name &&
      userImage.file.size === itemImage.file.size &&
      userImage.file.type === itemImage.file.type

    // 🔍 追踪日志：记录发送前的文件状态，帮助诊断重复图片问题
    const isSameObject = userImage.file === itemImage.file
    const fileTrackingData = {
      clientSubmissionId,
      userFile: {
        ...fileMeta(userImage.file)
      },
      itemFile: {
        ...fileMeta(itemImage.file)
      },
      isSameObject,
      isSameMetadata: sameMetadata,
      tryOnType: type
    }

    logger.info('upload', 'Try-on request initiated - file tracking', fileTrackingData)

    // 如果前端检测到同一对象引用，记录警告
    if (isSameObject) {
      logger.warn('upload', 'FRONTEND DETECTION: userImage.file and itemImage.file are the SAME object reference', fileTrackingData)
    }

    if (isSameObject) {
      setError({
        message: "You selected the same image for both slots. Please upload a different item image.",
        type: 'generic'
      })
      return
    }

    if (sameMetadata) {
      // Lock before the first await so two taps cannot create separate keys.
      submitInFlightRef.current = true
      const [userHash, itemHash] = await Promise.all([
        hashFileSha256(userImage.file),
        hashFileSha256(itemImage.file),
      ])

      submitInFlightRef.current = false
      const isSameContent = userHash && itemHash ? userHash === itemHash : true
      if (isSameContent) {
        logger.warn('upload', 'Try-on blocked on frontend due to identical user/item files', {
          clientSubmissionId,
          tryOnType: type,
          userMeta: fileMeta(userImage.file),
          itemMeta: fileMeta(itemImage.file),
          hashEnabled: Boolean(userHash && itemHash),
          sameContentSha256: userHash && itemHash ? userHash === itemHash : null,
        })

        setError({
          message: "Your photo and item image appear to be the same file. Please choose a different item image and try again.",
          type: 'generic'
        })
        return
      }
    }

    const resuming = submissionAttemptRef.current?.clientSubmissionId === clientSubmissionId
    if (!resuming) submissionOwnerRef.current = session?.user?.id || null
    if (submissionOwnerRef.current && submissionOwnerRef.current !== session?.user?.id) {
      setError({ type: 'generic', message: 'Your account changed. Please select your images again.' })
      return
    }
    submissionAttemptRef.current = attempt
    setIsProcessing(true)
    submitInFlightRef.current = true
    setCurrentStep("process")
    setError(null)

    try {
      const userType = quota.userType
      tryOnStartedAtRef.current = Date.now()
      analytics.trackTryOnStart(userType, remainingTrials, undefined, undefined, type)

      const formData = new FormData()
      formData.append("userImage", userImage.file)
      formData.append("itemImage", itemImage.file)
      formData.append("type", type)
      formData.append("clientSubmissionId", clientSubmissionId)
      if (submissionOwnerRef.current) formData.set('expectedUserId', submissionOwnerRef.current)

      // Resume on the original keyed endpoint without creating another staging slot.
      const submitForm = resuming ? formData : await stageIfEnabled(formData, 'try-on', session?.user?.id)
      const response = await fetch("/api/try-on/submit", {
        method: "POST",
        body: submitForm,
      })

      const data = await response.json()

      if (data.success) {
        const taskData = data.data

        // Check if task is already completed (synchronous processing)
        if (taskData.status === "completed" && taskData.resultImageUrl) {
          // Task completed immediately, display result
          const processingTime = tryOnStartedAtRef.current
            ? Date.now() - tryOnStartedAtRef.current
            : 0
          tryOnStartedAtRef.current = null
          analytics.trackTryOnComplete(userType, processingTime, true, type)
          setResult({
            imageUrl: taskData.resultImageUrl,
            taskId: taskData.taskId
          })
          setCurrentStep("result")
          setIsProcessing(false)
          submissionAttemptRef.current = null

          // Refresh session to update usage count
          console.log('✅ Try-on completed: Refreshing session to update usage count...')
          logger.info('general', 'Try-on completed, refreshing session')
          update().catch((error) => {
            const err = error instanceof Error ? error : new Error(String(error))
            console.error('❌ Failed to refresh session after try-on:', error)
            logger.error('general', 'Failed to refresh session after try-on', err)
          })
        } else if (taskData.status === "failed") {
          analytics.trackTryOnComplete(userType, Date.now() - (tryOnStartedAtRef.current ?? Date.now()), false, type)
          tryOnStartedAtRef.current = null
          submissionAttemptRef.current = null
          setError({ message: taskData.error || "Processing failed. You can start a new try-on.", type: 'generic' })
          setCurrentStep("select")
          setIsProcessing(false)
        } else {
          // Task still processing, or the original submit response was lost.
          // Retain the same logical request and its existing provider task.
          setCurrentTaskId(taskData.taskId)
          
          // Set message based on service type
          if (taskData.serviceType === 'gemini') {
             setProcessingMessage("AI is processing... (~15-30s)")
          } else {
             setProcessingMessage("Queued for high-quality processing... (~2-3 mins)")
          }
          
          // Keep isProcessing=true for polling to continue
        }
      } else {
        // Handle API errors with specific error types
        const processingTime = tryOnStartedAtRef.current
          ? Date.now() - tryOnStartedAtRef.current
          : 0
        tryOnStartedAtRef.current = null
        const definitePreDispatchRejection = [400, 403, 409].includes(response.status) &&
          data.code !== 'INVALID_STAGED_MEDIA' && data.code !== 'SUBMISSION_OWNER_CHANGED'
        // HTTP 5xx/lost response is not evidence that a generation failed.
        if (definitePreDispatchRejection) {
          analytics.trackTryOnComplete(userType, processingTime, false, type)
        }
        const errorMessage = data.error || "Try-on failed"
        const isQuotaError = response.status === 403 && errorMessage.includes("quota")

        if (definitePreDispatchRejection) {
          // These validation/quota/conflict responses cannot start a new provider call.
          submissionAttemptRef.current = null
        }
        setError({
          message: definitePreDispatchRejection ? errorMessage : "We could not confirm your submission. Use Resume Safe Request to check the same request without starting another generation.",
          type: isQuotaError ? 'quota' : definitePreDispatchRejection ? 'generic' : 'processing',
          statusCode: response.status
        })

        setCurrentStep("select")
        setIsProcessing(false)
      }
    } catch (error) {
      tryOnStartedAtRef.current = null
      // The HTTP response may be lost after a successful upstream acceptance.
      // Do not report a terminal generation failure for a transport ambiguity.
      const err = error instanceof Error ? error : new Error(String(error))
      console.error("Try-on failed:", error)
      logger.error('general', 'Try-on failed', err)
      setError({
        message: "We could not confirm your submission. Use Resume Safe Request to check the same request without starting another generation.",
        type: 'processing'
      })
      setCurrentStep("select")
      setIsProcessing(false)
    } finally {
      submitInFlightRef.current = false
    }
  }

  const handleTryAgain = () => {
    submissionAttemptRef.current = null
    setResult(null)
    setCurrentTaskId(null)
    setCurrentStep("select")  // Return to step 2 (select glasses) instead of step 1, keeping uploaded photos
  }

  const canProceed = Boolean(currentTaskId || (userImage && itemImage))

  const trackFaceAnalysisNudgeClick = (stage: 'pre' | 'post') => {
    const userType = quota.userType

    analytics.trackCustomEvent('try_on_face_analysis_nudge_click', {
      stage,
      source: 'try_on_glasses',
      user_type: userType,
      remaining_quota: remainingTrials,
      has_user_photo: Boolean(userImage),
      has_item_photo: Boolean(itemImage),
      task_id: result?.taskId,
    })
  }

  // Error Modal Component
  const ErrorModal = () => {
    if (!error) return null

    const isQuotaError = error.type === 'quota'
    const isUnconfirmed = error.type === 'processing'

    return (
      <div role="alertdialog" aria-modal="true" aria-labelledby="try-on-failure"
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
          {/* Header */}
          <div className={`p-4 border-b ${isQuotaError ? 'bg-red-50 border-red-200' : 'bg-orange-50 border-orange-200'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className={`w-5 h-5 ${isQuotaError ? 'text-red-600' : 'text-orange-600'}`} />
                <h3 id="try-on-failure" className={`font-semibold ${isQuotaError ? 'text-red-900' : 'text-orange-900'}`}>
                  {t(isQuotaError ? 'No Try-Ons Available' : isUnconfirmed ? 'Try-On Status Unconfirmed' : 'Try-On Failed')}
                </h3>
              </div>
              <button
                onClick={() => setError(null)}
                aria-label={t("Dismiss message")} className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-6">
            <p className={`text-sm mb-4 ${isQuotaError ? 'text-red-800' : 'text-gray-700'}`}>
              {t(error.message)}
            </p>

            {isQuotaError && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <p className="text-xs text-blue-800">
                  <strong>💡 {t('Tip:')}</strong> {t('You can purchase Credits or upgrade to Standard membership to continue using try-ons.')}
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t bg-gray-50 flex gap-3">
            <button
              onClick={() => setError(null)}
              className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              {t("Close")}
            </button>
            {isQuotaError && (
              <Link
                href={pricingHref}
                onClick={() => {
                  const userType = quota.userType
                  analytics.trackQuotaExhaustedCTA('error_modal', userType)
                }}
                className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors text-center"
              >
                {t("View Plans")}
              </Link>
            )}
          </div>
        </div>
      </div>
    )
  }

  const pendingRequests = olderUnconfirmedTasks.length > 0 && !result ? (
        <section aria-label="Unconfirmed Try-On requests" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <h2 className="font-semibold">Previous Try-On status needs confirmation</h2>
          <p className="mt-1 text-sm">
            We cannot confirm whether the provider accepted these requests. They remain on record;
            checking them will not start a new generation or use another credit.
          </p>
          <ul className="mt-3 space-y-2">
            {olderUnconfirmedTasks.map((pending) => (
              <li key={pending.taskId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2">
                <div className="min-w-0">
                  <span className="block text-xs text-gray-600">Support reference</span>
                  <code className="break-all text-xs">{pending.taskId}</code>
                </div>
                <button
                  type="button"
                  aria-label={`Check status of request ${pending.taskId}`}
                  disabled={isProcessing}
                  onClick={() => {
                    setCurrentTaskId(pending.taskId)
                    setError(null)
                    setCurrentStep('process')
                    setProcessingMessage('Checking your existing request; no new generation will be started.')
                    setIsProcessing(true)
                  }}
                  className="min-h-11 rounded-lg border border-amber-600 px-3 py-2 text-sm font-medium hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
                >
                  Check existing status
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs">
            If the status stays unconfirmed, contact support with the reference above.
            Do not submit the same photos again solely because this request is old.
          </p>
        </section>
      ) : null

  const comparePhoto = isGlassesTryOn && userImage && submissionOwnerRef.current && submissionOwnerRef.current === session?.user?.id
    ? { file: userImage.file, owner: submissionOwnerRef.current } : undefined

  if (locale === "en") {
    // Closing the error dialog must not lose the replay action. The request
    // reference survives an ambiguous response until a file is replaced.
    const resume = !isProcessing && Boolean(submissionAttemptRef.current)
    const recover = currentTaskId ? "Check Existing Try-On" : resume ? "Resume Safe Request" : null
    const direct = isGlassesTryOn && searchParams.get("source") === "free-face-shape-detector"
    const advisor = isGlassesTryOn && (result || (!isProcessing && !isFaceNudgeDismissed)) ? (
      <StudioAdvisor
        href={faceAnalysisHref}
        onClick={() => trackFaceAnalysisNudgeClick(result ? "post" : "pre")}
        onDismiss={result ? undefined : () => setIsFaceNudgeDismissed(true)}
      />
    ) : null
    const selectPhoto = () => document.getElementById("try-on-user-photo")?.click()
    const selectItem = () => document.getElementById("try-on-item-photo")?.click()

    return (
      <div className={studio.workspace} data-preview-active={Boolean(result || isProcessing || recover) || undefined}>
        <ErrorModal />
        <StudioBar resultId={result?.taskId} help={isGlassesTryOn ? undefined : photoTips[type]} />
        {pendingRequests}
        {result ? (
          <StudioResult photo={userImage?.preview} result={result} tryAgain={handleTryAgain}
            comparePhoto={comparePhoto}
            glasses={isGlassesTryOn} advisor={advisor} />
        ) : (
          <section className={studio.stage}>
            <div className={studio.copy}>
              <p className={studio.kicker}>{direct ? "From your free check" : "Virtual try-on"}</p>
              <h1 className={studio.title}>
                {isProcessing ? "Creating your look…" : canProceed ? "Ready for a look?" :
                  isGlassesTryOn ? direct ? "Try your own pair." : "Bring your own frame." : config.displayName}
              </h1>
              <p className={studio.lead}>{canProceed ? "We’ll use these two images to make one preview." : photoTips[type]}</p>
              <div className={studio.rows}>
                <ImageUpload compact inputId="try-on-user-photo" iconType="user" label="Your Photo"
                  description={isGlassesTryOn ? "Face the camera without glasses." : "Use good lighting."}
                  selectedFile={userImage?.file} onPreparing={setPreparingPhoto}
                  onImageSelect={handleUserImageSelect} onImageRemove={handleUserImageRemove}
                  loading={isProcessing} currentImage={userImage?.preview} />
                <ImageUpload compact inputId="try-on-item-photo" iconType={config.iconType}
                  label={config.itemImageLabel} description={isGlassesTryOn ? "A front view or store screenshot" : config.itemImagePlaceholder}
                  selectedFile={itemImage?.file} onPreparing={setPreparingItem}
                  onImageSelect={handleItemImageSelect} onImageRemove={handleItemImageRemove}
                  loading={isProcessing} currentImage={itemImage?.preview} />
              </div>
              {isProcessing ? (
                <p role="status">{processingMessage}</p>
              ) : hasQuota || recover ? (
                // Keep the literal text "Try On" for verified checkout resumption.
                canProceed ? (
                  <button type="button" className={studio.button} disabled={preparingPhoto || preparingItem} onClick={handleStartTryOn}>
                    {recover || "Try On"}{!recover && <span className={studio.price} aria-hidden="true" />} <Sparkles size={18} />
                  </button>
                ) : (
                  <div className={studio.actions}>
                    <button type="button" className={studio.button} onClick={userImage ? selectItem : selectPhoto}>
                      {!userImage ? "Choose my photo" : isGlassesTryOn ? "Choose a frame image" : "Choose item image"} <ArrowRight size={18} />
                    </button>
                    {isGlassesTryOn && <Link className={studio.link} href="/en/try-on/glasses/compare">View styles</Link>}
                  </div>
                )
              ) : (
                <Link className={studio.button} href={pricingHref}
                  onClick={() => analytics.trackQuotaExhaustedCTA("try_on", quota.userType)}>View Plans <ArrowRight size={18} /></Link>
              )}
              <p className={studio.note}><AlertCircle size={16} />
                {session?.user?.isPremiumActive ? "Standard" : "Free"} · {remainingTrials} {remainingTrials === 1 ? "credit" : "credits"} left.
                Each successful preview uses 1 credit.
              </p>
              {advisor}
            </div>
            <StudioPortrait photo={userImage?.preview} change={selectPhoto}>
              {isProcessing ? <LoadingState message={processingMessage} type={type} /> :
                !userImage && !isGlassesTryOn ? <EmptyState type={type} /> : null}
            </StudioPortrait>
          </section>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto [overflow-wrap:anywhere]" data-preview-active={localizedResult ? true : undefined}>
      <h1 className="sr-only">{t(config.name)} · {t('Try-On')}</h1>
      {/* Error Modal */}
      <ErrorModal />
      {/* Step Indicator */}
      <div className="flex items-center justify-center mb-8">
        <div className="flex items-center gap-2 text-sm sm:gap-4 sm:text-base">
          <div className={`flex items-center ${currentStep !== "upload" ? "text-green-600" : "text-blue-600"}`}>
            <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${
              currentStep !== "upload" ? "bg-green-100" : "bg-blue-100"
            }`}>
              <User className="w-4 h-4" />
            </div>
            <span className="ms-1 font-medium sm:ms-2">{t('Photo')}</span>
          </div>

          <ArrowRight className="w-4 h-4 shrink-0 text-gray-400 rtl:rotate-180" />

          <div className={`flex items-center ${
            currentStep === "select" ? "text-blue-600" :
            ["process", "result"].includes(currentStep) ? "text-green-600" : "text-gray-400"
          }`}>
            <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${
              currentStep === "select" ? "bg-blue-100" :
              ["process", "result"].includes(currentStep) ? "bg-green-100" : "bg-gray-100"
            }`}>
              {getItemIcon()}
            </div>
            <span className="ms-1 font-medium sm:ms-2">{t(config.name)}</span>
          </div>

          <ArrowRight className="w-4 h-4 shrink-0 text-gray-400 rtl:rotate-180" />

          <div className={`flex items-center ${
            currentStep === "process" ? "text-blue-600" :
            currentStep === "result" ? "text-green-600" : "text-gray-400"
          }`}>
            <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${
              currentStep === "process" ? "bg-blue-100" :
              currentStep === "result" ? "bg-green-100" : "bg-gray-100"
            }`}>
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="ms-1 font-medium sm:ms-2">{t('Try-On')}</span>
          </div>
        </div>
      </div>

      {pendingRequests}

      {isGlassesTryOn && !result && !isProcessing && !isFaceNudgeDismissed ? (
        <FaceAnalysisNudge
          href={faceAnalysisHref}
          variant="pre"
          onCtaClick={() => trackFaceAnalysisNudgeClick('pre')}
          onDismiss={() => setIsFaceNudgeDismissed(true)}
          className="mb-6"
        />
      ) : null}

      {/* Main Content: Mobile-first layout with reordering */}
      {/* On mobile, show the result first once it is ready. */}
      {/* Desktop: Left (Upload) | Right (Result), Button below */}
      <div className="flex flex-col lg:grid lg:grid-cols-[400px_1fr] gap-8">
        {/* Photo uploads */}
        <div className="space-y-5 order-1 lg:order-1">
          {/* User Photo Upload */}
          <ImageUpload
            selectedFile={userImage?.file}
            onImageSelect={handleUserImageSelect}
            onImageRemove={handleUserImageRemove}
            currentImage={userImage?.preview}
            label={t("Your Photo")}
            description={t("Clear front-facing photo")}
            loadingText={t('Processing image...')}
            uploadText={t('Click or drag to upload')}
            dropText={t('Drop to upload')}
            loading={isProcessing}
            height="h-[300px]"
            iconType="user"
          />

          {/* Item Photo Upload (Glasses, Outfit, etc.) */}
          <ImageUpload
            selectedFile={itemImage?.file}
            onImageSelect={handleItemImageSelect}
            onImageRemove={handleItemImageRemove}
            currentImage={itemImage?.preview}
            label={t(config.itemImageLabel)}
            description={t(config.itemImagePlaceholder)}
            loadingText={t('Processing image...')}
            uploadText={t('Click or drag to upload')}
            dropText={t('Drop to upload')}
            loading={isProcessing}
            height="h-[180px]"
            iconType={config.iconType}
          />
        </div>

        {/* Action Button with Status - Second on mobile (sticky), below grid on desktop */}
        {(!localizedResult || !hasQuota) && <div className="order-2 lg:order-3 lg:col-span-2 sticky bottom-0 lg:static bg-white py-4 lg:py-0 -mx-4 px-4 lg:mx-0 lg:px-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] lg:shadow-none z-10">
          {(hasQuota || Boolean(currentTaskId) || (error?.type === 'processing' && Boolean(submissionAttemptRef.current))) ? (
            // Normal state: Clean action bar
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-sm text-gray-600">
                <span className="inline-flex items-center px-2.5 py-1 bg-gray-100 rounded-full font-medium">
                  {session?.user?.isPremiumActive ? "Standard" : t("Free")}
                </span>
                <span>
                  {t('Remaining:')} <strong className="text-gray-900">{remainingTrials}</strong>
                </span>
              </div>
              <button
                data-try-on-action={!currentTaskId && !(error?.type === 'processing' && submissionAttemptRef.current) && !isProcessing ? 'start' : undefined}
                onClick={handleStartTryOn}
                disabled={!canProceed || isProcessing}
                className="flex items-center px-8 py-3 text-white transition-colors bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? (
                  <>
                    <div className="w-5 h-5 me-2 border-2 border-white rounded-full border-t-transparent animate-spin" />
                    {t(processingMessage)}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 me-2" />
                    {t(currentTaskId ? "Check Existing Try-On" : error?.type === 'processing' && submissionAttemptRef.current ? "Resume Safe Request" : "Try On")}
                  </>
                )}
              </button>
            </div>
          ) : (
            // Exhausted state: pricing CTA
            <div className="p-4 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 rounded-xl border border-blue-200">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex-shrink-0">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {t("You've used all your try-ons!")}
                    </p>
                    <p className="text-xs text-gray-600">
                      {t('Review the available plans to continue with more try-ons.')}
                    </p>
                  </div>
                </div>
                <Link
                  href={pricingHref}
                  onClick={() => {
                    const userType = quota.userType
                    analytics.trackQuotaExhaustedCTA('try_on', userType)
                  }}
                  className="flex shrink-0 items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg font-medium text-sm hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md hover:shadow-lg"
                >
                  {t("View Plans")}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          )}
        </div>}

        {/* Keep a finished preview ahead of the editing controls on narrow screens. */}
        <div ref={resultPanel} className={cn(
          "overflow-hidden border-2 border-gray-300 border-dashed rounded-lg lg:order-2 bg-gray-50 flex flex-col",
          localizedResult ? "order-first h-[min(500px,70svh)] lg:h-[500px]" : "order-3",
          !localizedResult && (result || isProcessing ? "h-[500px]" : "h-[200px] lg:h-[500px]")
        )}>
          {isProcessing ? (
            <LoadingState message={t(processingMessage)} type={type} />
          ) : result ? (
            <div className={cn("h-full flex flex-col", localizedResult ? "p-2 sm:p-6" : "p-6")}>
              <ResultDisplay
                key={result.taskId}
                locale={localizedResult ? locale : undefined}
                originalPhoto={comparePhoto ? userImage?.preview : undefined}
                comparePhoto={comparePhoto}
                resultImageUrl={result.imageUrl}
                taskId={result.taskId}
                onTryAgain={handleTryAgain}
              />
            </div>
          ) : (
            <EmptyState type={type} message={t(config.emptyStateMessage)} />
          )}
        </div>

        {isGlassesTryOn && result ? (
          <div className="order-4 lg:col-span-2">
            <FaceAnalysisNudge
              href={faceAnalysisHref}
              variant="post"
              onCtaClick={() => trackFaceAnalysisNudgeClick('post')}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}
