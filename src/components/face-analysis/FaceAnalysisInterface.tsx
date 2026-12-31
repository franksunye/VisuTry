'use client'

import { reportCopy } from './reportCopy'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { stageIfEnabled } from '@/lib/private-upload-client'
import { useSession } from 'next-auth/react'
import { useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import ui from './FaceStudio.module.css'
import { ArrowLeft, Camera, CheckCircle2, HelpCircle, RotateCcw, ScanFace, Sparkles } from 'lucide-react'
import { ImageUpload } from '@/components/upload/ImageUpload'
import { LoadingState } from '@/components/try-on/LoadingState'
import {
  FACE_ANALYSIS_CREDIT_COST,
  FACE_ANALYSIS_LAYOUT,
} from '@/config/face-analysis'
import { FaceAnalysisTaskResponse } from '@/types/face-analysis'
import { analytics, getCheckoutAttribution, getUserType, type ProductType } from '@/lib/analytics'
import { firstReportSignal } from '@/lib/face-report-measurement'
import { analyzeFaceGeometryFromFile } from '@/lib/face-landmark-client'
import { consumeFaceAnalysisPhotoHandoff } from '@/lib/face-analysis-photo-handoff'
import { PRICE_CONFIG, QUOTA_CONFIG } from '@/config/pricing'
import { FaceAnalysisStepper } from './FaceAnalysisStepper'
import { FaceAnalysisResult } from './FaceAnalysisResult'
import { cn } from '@/utils/cn'

type Step = 'photo' | 'analysis' | 'report' | 'analyzing'

const TASK_POLL_INTERVAL_MS = 2_000
const TASK_POLL_BUDGET_MS = 330_000
const TASK_LOOKUP_TIMEOUT_MS = 10_000
const SUBMISSION_ACK_TIMEOUT_MS = 60_000
const MAX_CONSECUTIVE_LOOKUP_FAILURES = 3

function isPendingTask(task: FaceAnalysisTaskResponse) {
  return task.status === 'processing' || task.status === 'pending'
}

async function readTask(taskId: string, signal?: AbortSignal) {
  const timeoutController = signal ? undefined : new AbortController()
  const timeout = timeoutController
    ? setTimeout(() => timeoutController.abort(), TASK_LOOKUP_TIMEOUT_MS)
    : undefined
  try {
    const response = await fetch(`/api/face-analysis/${encodeURIComponent(taskId)}`, {
      cache: 'no-store',
      signal: signal ?? timeoutController?.signal,
    })
    const json = await response.json()
    if (!json.success || json.data?.id !== taskId) {
      throw new Error(json.error || 'Unable to retrieve this analysis')
    }
    return json as { success: true; data: FaceAnalysisTaskResponse }
  } finally {
    clearTimeout(timeout)
  }
}

const REPORT_NAV_ITEMS = [
  { label: 'Overview', href: '#overview' },
  { label: 'Face Analysis', href: '#face-analysis-details' },
  { label: 'Recommendations', href: '#recommendations' },
  { label: 'Style Guide', href: '#style-guide' },
]

export function FaceAnalysisInterface() {
  const { data: session, update } = useSession()
  const params = useParams()
  const locale = (params.locale as string) || 'en'
  const searchParams = useSearchParams()
  const t = useTranslations('faceAnalysis')
  // The server deliberately omits the protected photo on a locked report.
  // Keep only the association with an acknowledged submission in this mount.
  const [portraitTaskId, setPortraitTaskId] = useState<string | null>(null)
  const [userImage, setUserImage] = useState<{ file: File; preview: string } | null>(null)
  const [currentStep, setCurrentStep] = useState<Step>('photo')
  const [task, setTask] = useState<FaceAnalysisTaskResponse | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isRestoringTask, setIsRestoringTask] = useState(false)
  const [isUnlocking, setIsUnlocking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pollingTaskId, setPollingTaskId] = useState<string | null>(null)
  const [pollingRun, setPollingRun] = useState(0)
  const [recoverableTaskId, setRecoverableTaskId] = useState<string | null>(null)
  // A lost acknowledgement is not a failed task. Keep the exact request in
  // memory only until a task is identified or the user replaces this photo.
  const [unacknowledged, setUnacknowledged] = useState<{
    owner: string
    submissionId: string
    geometry: string
    locale: string
    startedAt: number
  } | null>(null)
  const photoVersion = useRef(0)
  const activeOwner = useRef(session?.user?.id)
  useEffect(() => {
    // A transient NextAuth refresh has no owner. The gate unmounts on sign-out.
    if (session?.user?.id) activeOwner.current = session.user.id
  }, [session?.user?.id])
  const activePost = useRef<AbortController | null>(null)
  const submitInFlightRef = useRef(false)
  const mountedRef = useRef(true)
  const completedEventsRef = useRef(new Set<string>())
  const syncedTasksRef = useRef(new Set<string>())
  const pollingDeadlineRef = useRef(0)
  const analysisContextRef = useRef<{
    taskId?: string
    startedAt: number
    userType: ReturnType<typeof getUserType>
  } | null>(null)
  const handledQueryRef = useRef<string | null>(null)
  const handledPhotoHandoffRef = useRef<string | null>(null)
  // React StrictMode and session refresh can re-run the effect while an
  // IndexedDB read is pending. Share that one-time read across effect runs
  // so the first cancelled listener cannot silently consume the only photo.
  const pendingPhotoHandoffRef = useRef<{ id: string; promise: Promise<File | null> } | null>(null)
  const handoffPreviewUrlRef = useRef<string | null>(null)

  const remainingTrials = session?.user?.remainingTrials ?? 0
  const hasQuota = remainingTrials >= FACE_ANALYSIS_CREDIT_COST
  const canReplay = !!unacknowledged && unacknowledged.owner === session?.user?.id
  const purchasedCreditsRemaining = Math.max(
    0,
    (session?.user?.creditsPurchased ?? 0) - (session?.user?.creditsUsed ?? 0)
  )
  const willUseIncludedAnalysisCredit = Boolean(
    session
      && !session.user.isPremiumActive
      && purchasedCreditsRemaining === 0
      && (session.user.freeTrialsUsed ?? 0) < QUOTA_CONFIG.FREE_TRIAL
  )
  const userType = getUserType(
    !!session?.user?.isPremiumActive,
    purchasedCreditsRemaining,
    !!session
  )
  const isCompleted = task?.status === 'completed' && !isProcessing

  const rememberTask = useCallback((taskId: string) => {
    // Save the durable task as soon as submission is accepted. Reloading this
    // URL resumes reads of the same task instead of submitting another AI call.
    const nextUrl = new URL(window.location.href)
    nextUrl.searchParams.set('taskId', taskId)
    nextUrl.searchParams.delete('unlock')
    handledQueryRef.current = `${taskId}:`
    window.history.replaceState(null, '', nextUrl.toString())
  }, [])

  const finishTask = useCallback(async (
    completedTask: FaceAnalysisTaskResponse,
    options: { syncSession: boolean; trackCompletion: boolean },
  ) => {
    if (!mountedRef.current) return
    setTask({
      ...completedTask,
      createdAt: completedTask.createdAt || new Date().toISOString(),
      progress: 100,
    })
    setPollingTaskId(null)
    setRecoverableTaskId(null)
    setIsProcessing(false)
    setCurrentStep('report')
    setError(null)
    submitInFlightRef.current = false
    rememberTask(completedTask.id)

    const context = analysisContextRef.current
    if (options.trackCompletion && context?.taskId === completedTask.id
      && !completedEventsRef.current.has(completedTask.id)) {
      completedEventsRef.current.add(completedTask.id)
      analytics.trackFaceAnalysisComplete(
        completedTask.basicResult?.faceShape || 'unknown',
        completedTask.basicResult?.confidence ?? 0,
        Math.max(0, Date.now() - context.startedAt),
        context.userType,
      )
    }

    if (options.syncSession && !syncedTasksRef.current.has(completedTask.id)) {
      syncedTasksRef.current.add(completedTask.id)
      // A session refresh failure must not discard an already-saved report or
      // turn it into another paid submission. A later session refresh can retry.
      try { await update() } catch { /* The completed report remains available. */ }
    }
  }, [rememberTask, update])

  const startTaskPolling = useCallback((taskId: string, pendingTask?: FaceAnalysisTaskResponse) => {
    if (pendingTask) setTask(pendingTask)
    if (analysisContextRef.current?.taskId !== taskId) {
      const createdAt = pendingTask?.createdAt ? Date.parse(pendingTask.createdAt) : NaN
      analysisContextRef.current = {
        taskId,
        startedAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
        userType,
      }
    }
    // This guard stays held while polling is paused too. Only explicitly
    // selecting a new photo or reaching a terminal task enables a new POST.
    submitInFlightRef.current = true
    setRecoverableTaskId(taskId)
    pollingDeadlineRef.current = Date.now() + TASK_POLL_BUDGET_MS
    setPollingTaskId(taskId)
    setPollingRun((run) => run + 1)
    setIsProcessing(true)
    setCurrentStep('analyzing')
    setError(null)
    rememberTask(taskId)
  }, [rememberTask, userType])

  const refreshTask = useCallback(
    async (taskId: string, options?: { syncSession?: boolean }) => {
      const json = await readTask(taskId)
      if (!mountedRef.current) return json
      if (json.data.status === 'completed') {
        await finishTask(json.data, { syncSession: options?.syncSession ?? false, trackCompletion: false })
      } else if (isPendingTask(json.data)) {
        startTaskPolling(taskId, json.data)
      } else {
        setTask(json.data)
        setIsProcessing(false)
        setPollingTaskId(null)
        setRecoverableTaskId(null)
      }
      return json
    },
    [finishTask, startTaskPolling]
  )

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      activePost.current?.abort()
      submitInFlightRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!pollingTaskId) return
    let stopped = false
    let inFlight = false
    let failures = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let requestTimer: ReturnType<typeof setTimeout> | undefined
    let controller: AbortController | undefined
    const deadlineAt = pollingDeadlineRef.current

    const pause = () => {
      stopped = true
      setPollingTaskId(null)
      setIsProcessing(false)
      setCurrentStep('analysis')
      // Keep recoverableTaskId and the submission guard: a failed lookup says
      // nothing about the provider outcome, so recovery must remain GET-only.
    }

    const schedule = (delay = TASK_POLL_INTERVAL_MS) => {
      if (!stopped) timer = setTimeout(poll, delay)
    }

    const poll = async () => {
      if (stopped || inFlight) return
      if (Date.now() >= deadlineAt) { pause(); return }
      if (document.visibilityState === 'hidden') { schedule(); return }
      inFlight = true
      controller = new AbortController()
      requestTimer = setTimeout(() => controller?.abort(), TASK_LOOKUP_TIMEOUT_MS)
      try {
        const { data: currentTask } = await readTask(pollingTaskId, controller.signal)
        if (stopped) return
        failures = 0
        if (currentTask.status === 'completed') {
          stopped = true
          await finishTask(currentTask, { syncSession: true, trackCompletion: true })
        } else if (currentTask.status === 'failed') {
          stopped = true
          setTask(currentTask)
          setPollingTaskId(null)
          setRecoverableTaskId(null)
          setIsProcessing(false)
          setCurrentStep('analysis')
          submitInFlightRef.current = false
          const message = currentTask.errorMessage || 'Face analysis failed'
          setError(message)
          analytics.trackFaceAnalysisFailed(message, analysisContextRef.current?.userType ?? userType)
        } else {
          setTask(currentTask)
          schedule()
        }
      } catch {
        if (stopped) return
        failures += 1
        if (failures >= MAX_CONSECUTIVE_LOOKUP_FAILURES || Date.now() >= deadlineAt) {
          pause()
        } else {
          schedule(TASK_POLL_INTERVAL_MS * failures)
        }
      } finally {
        clearTimeout(requestTimer)
        controller = undefined
        inFlight = false
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !stopped && !inFlight) {
        clearTimeout(timer)
        void poll()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    void poll()
    return () => {
      stopped = true
      clearTimeout(timer)
      clearTimeout(requestTimer)
      controller?.abort()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [pollingTaskId, pollingRun, finishTask, userType])

  const handleAnalyze = async () => {
    if (recoverableTaskId) {
      startTaskPolling(recoverableTaskId)
      return
    }
    const owner = session?.user?.id
    if (!owner || !userImage || submitInFlightRef.current) return
    if (unacknowledged ? !canReplay : !hasQuota) return
    const version = photoVersion.current

    if (isCompleted || task?.status === 'failed') {
      setTask(null)
      setCurrentStep('analysis')
      setError(null)
    }

    submitInFlightRef.current = true
    setError(null)
    setIsProcessing(true)
    setCurrentStep('analyzing')

    const startTime = unacknowledged?.startedAt ?? Date.now()
    analysisContextRef.current = { startedAt: startTime, userType }
    let acceptedPendingTask = false
    let awaitingAck = false
    let timeout: ReturnType<typeof setTimeout> | undefined
    const controller = new AbortController()
    if (!unacknowledged) analytics.trackFaceAnalysisStart(userType, remainingTrials)

    try {
      const submission = unacknowledged ?? {
        owner,
        submissionId: crypto.randomUUID(),
        geometry: JSON.stringify(await analyzeFaceGeometryFromFile(userImage.file)),
        locale,
        startedAt: startTime,
      }
      if (!mountedRef.current || version !== photoVersion.current) return
      if (activeOwner.current !== owner) throw new Error('Please select your photo again.')
      const formData = new FormData()
      formData.append('userImage', userImage.file)
      formData.append('clientSubmissionId', submission.submissionId)
      // Another tab can change the session cookie before this tab refreshes.
      // The API authenticates independently and rejects a mismatched owner.
      formData.append('expectedUserId', submission.owner)
      formData.append('geometryAnalysis', submission.geometry)
      formData.append('siteLocale', submission.locale)

      setUnacknowledged(submission)
      awaitingAck = true
      // A stalled upload/response says nothing about server execution. Release
      // the UI for a manual same-key retry, never dispatch on timeout.
      activePost.current = controller
      timeout = setTimeout(() => controller.abort(), SUBMISSION_ACK_TIMEOUT_MS)
      const submitForm = unacknowledged ? formData : await stageIfEnabled(formData, 'face', submission.owner, controller.signal)
      const response = await fetch('/api/face-analysis/submit', {
        method: 'POST',
        headers: { 'x-visutry-face-analysis-protocol': 'async-v1-keyed' },
        signal: controller.signal,
        body: submitForm,
      })
      const json = await response.json()
      clearTimeout(timeout)
      if (!mountedRef.current || version !== photoVersion.current) return

      if (activeOwner.current !== owner) throw new Error('Please select your photo again.')
      if (json.success !== true) {
        // UNKNOWN, PENDING, conflicts and transport errors never authorize
        // another key. Only an explicit terminal failure allows a new run.
        if (response.status === 409 && json.success === false && json.code === 'SUBMISSION_FAILED') {
          awaitingAck = false
          setUnacknowledged(null)
        }
        throw new Error(json.error || 'Failed to start analysis')
      }

      const taskId = json.data?.task?.id
      if (response.ok === false || typeof taskId !== 'string' || !taskId.trim()
        || (json.data.taskId !== undefined && json.data.taskId !== taskId)) {
        throw new Error('Unexpected analysis response')
      }
      if (json.data.status === 'completed' && json.data.task.status === 'completed') {
        setUnacknowledged(null)
        setPortraitTaskId(taskId)
        analysisContextRef.current = { taskId: json.data.task.id, startedAt: startTime, userType }
        await finishTask(json.data.task, { syncSession: true, trackCompletion: true })
        return
      }

      if (json.data.status === 'processing' && json.data.taskId === taskId && isPendingTask(json.data.task)) {
        setUnacknowledged(null)
        setPortraitTaskId(taskId)
        analysisContextRef.current = { taskId: json.data.taskId, startedAt: startTime, userType }
        acceptedPendingTask = true
        startTaskPolling(json.data.taskId, json.data.task)
        return
      }

      throw new Error('Unexpected analysis response')
    } catch (err) {
      if (!mountedRef.current || version !== photoVersion.current) return
      const message = controller.signal.aborted
        ? 'We could not confirm this request. Try again here to recover the same analysis.'
        : err instanceof Error ? err.message : 'Failed to start analysis'
      if (!awaitingAck) analytics.trackFaceAnalysisFailed(message, userType)
      setError(message)
      setIsProcessing(false)
      setCurrentStep('analysis')
    } finally {
      clearTimeout(timeout)
      if (activePost.current === controller) activePost.current = null
      if (!acceptedPendingTask && version === photoVersion.current) submitInFlightRef.current = false
    }
  }

  const handleUnlock = async () => {
    if (!task) return
    setIsUnlocking(true)
    setError(null)

    try {
      const successUrl = `${window.location.origin}/${locale}/face-analysis?unlock=success&taskId=${task.id}&session_id={CHECKOUT_SESSION_ID}`
      const cancelUrl = `${window.location.origin}/${locale}/face-analysis?unlock=cancel&taskId=${task.id}&checkout_product=CREDITS_PACK&checkout_value=${PRICE_CONFIG.CREDITS_PACK / 100}`

      const response = await fetch('/api/payment/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productType: 'CREDITS_PACK',
          successUrl,
          cancelUrl,
          unlockTaskId: task.id,
          attribution: getCheckoutAttribution(locale),
          locale,
        }),
      })

      const json = await response.json()
      if (!json.success || !json.data?.url) {
        throw new Error(json.error || 'Failed to create checkout session')
      }

      analytics.trackBeginCheckout(
        'CREDITS_PACK' as ProductType,
        PRICE_CONFIG.CREDITS_PACK / 100,
        {
          checkoutSessionId: json.data.sessionId,
          purchaseContext: 'face_analysis_report',
          faceAnalysisTaskId: task.id,
        },
      )
      window.location.href = json.data.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start checkout')
      setIsUnlocking(false)
    }
  }

  useEffect(() => {
    const source = searchParams.get('source')
    const handoffId = searchParams.get('photoHandoff')
    if (source !== 'free-face-shape-detector' || !handoffId) return
    if (handledPhotoHandoffRef.current === handoffId) return

    // Reuse the *same* IndexedDB consumption promise on StrictMode's
    // setup -> cleanup -> setup cycle. A cancelled effect must not consume
    // the photo and then prevent the replacement effect from restoring it.
    if (pendingPhotoHandoffRef.current?.id !== handoffId) {
      pendingPhotoHandoffRef.current = {
        id: handoffId,
        promise: consumeFaceAnalysisPhotoHandoff(handoffId),
      }
    }

    const version = photoVersion.current
    let cancelled = false
    pendingPhotoHandoffRef.current.promise
      .then((file) => {
        if (cancelled) return
        handledPhotoHandoffRef.current = handoffId
        if (!file || version !== photoVersion.current || submitInFlightRef.current) return

        const preview = URL.createObjectURL(file)
        handoffPreviewUrlRef.current = preview
        photoVersion.current += 1
        setUnacknowledged(null)
        setPortraitTaskId(null)
        setUserImage({ file, preview })
        setCurrentStep('analysis')
        setTask(null)
        setError(null)
        analytics.trackFaceAnalysisUpload(file.type || 'unknown', file.size, userType, 'detector_handoff')
        analytics.trackFaceAnalysisPhotoHandoffRestored(searchParams.get('faceShape'))
      })
      .catch(() => {
        if (!cancelled) handledPhotoHandoffRef.current = handoffId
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
  }, [searchParams, userType])

  useEffect(() => {
    return () => {
      if (handoffPreviewUrlRef.current) URL.revokeObjectURL(handoffPreviewUrlRef.current)
    }
  }, [])

  useEffect(() => {
    const unlock = searchParams.get('unlock')
    const taskId = searchParams.get('taskId')
    if (!taskId) return

    const queryKey = `${taskId}:${unlock ?? ''}`
    if (handledQueryRef.current === queryKey) return
    handledQueryRef.current = queryKey

    if (unlock === 'success') {
      // Consume the one-shot payment return marker before refreshing the
      // session. session.update() temporarily sets NextAuth to loading; if a
      // gate ever remounts this component, the clean URL prevents the unlock
      // flow from starting again.
      const nextUrl = new URL(window.location.href)
      nextUrl.searchParams.delete('unlock')
      handledQueryRef.current = `${taskId}:`
      window.history.replaceState(null, '', nextUrl.toString())

      setIsRestoringTask(true)
      refreshTask(taskId, { syncSession: true })
        .then(({ success, data }) => {
          // The checkout return can arrive before the webhook unlocks the report.
          if (success === true && data?.id === taskId && data.status === 'completed' && data.reportUnlocked === true) {
            if (firstReportSignal(taskId, 'face_analysis_unlock_success')) {
              analytics.trackFaceAnalysisUnlockSuccess(taskId)
            }
          }
        })
        .catch(() => {
          if (!mountedRef.current) return
          setRecoverableTaskId(taskId)
          submitInFlightRef.current = true
        })
        .finally(() => {
          if (mountedRef.current) setIsRestoringTask(false)
        })
      return
    }

    if (!unlock) {
      setIsRestoringTask(true)
      refreshTask(taskId, { syncSession: false })
        .catch(() => {
          if (!mountedRef.current) return
          setRecoverableTaskId(taskId)
          submitInFlightRef.current = true
        })
        .finally(() => {
          if (mountedRef.current) setIsRestoringTask(false)
        })
    }
  }, [searchParams, refreshTask])

  const stepperStep =
    currentStep === 'analyzing' ? 'analyzing' : currentStep === 'report' ? 'report' : currentStep

  const hasResult = !isProcessing && task?.status === 'completed' && !!task.basicResult

  const studio = locale === 'en'
  const showPhoto = studio && !isProcessing && !isRestoringTask && !task && !recoverableTaskId
  const hideEmptyResultOnMobile = !userImage && !isProcessing && !isRestoringTask && !task && !recoverableTaskId

  return (
    <div className={studio ? cn(ui.shell, !hasResult && ui.wide) : FACE_ANALYSIS_LAYOUT.container}>
      {!studio && <FaceAnalysisStepper currentStep={stepperStep} />}
      {studio && !hasResult && (
        <div className={cn(ui.bar, 'px-5 md:px-9')}>
          <Link href="/en"><ArrowLeft size={16} /> Back</Link>
          <div className={ui.steps}><FaceAnalysisStepper currentStep={stepperStep} /></div>
          <Link href="/en/face-shape-detector#photo-help"><HelpCircle size={16} /> Help</Link>
        </div>
      )}

      <div
        className={studio ? (hasResult ? undefined : ui.stage) : cn(
          hasResult
            ? 'flex flex-col gap-5 2xl:grid 2xl:grid-cols-[260px_minmax(0,1fr)]'
            : FACE_ANALYSIS_LAYOUT.grid
        )}
      >
        <div className={cn(!studio && 'order-1', 'space-y-4 sm:space-y-5')}>
          {hasResult && task?.basicResult ? (
            <ReportSideRail
              locale={locale}
              studio={studio}
              task={task}
              remainingTrials={remainingTrials}
              onAnalyzeAgain={() => {
                setTask(null)
                setCurrentStep(userImage ? 'analysis' : 'photo')
                setError(null)
                const nextUrl = new URL(window.location.href)
                nextUrl.searchParams.delete('taskId')
                nextUrl.searchParams.delete('unlock')
                window.history.replaceState(null, '', nextUrl.toString())
              }}
            />
          ) : isRestoringTask ? (
            <ReportRailSkeleton />
          ) : (
            <>
              {studio && (
                <div>
                  <p className={ui.eyebrow}><ScanFace size={16} /> Glasses Advisor</p>
                  <h1 className={ui.heading}>
                    {isProcessing || recoverableTaskId ? 'Your analysis.' : userImage ? 'Start your analysis.' : 'Get personal frame advice.'}
                  </h1>
                  <p className={ui.body}>
                    {userImage ? 'We’ll analyze your features and show a preview of your frame recommendations.' :
                      'Start with one front-facing photo. You can review your photo before starting the analysis.'}
                  </p>
                </div>
              )}
              <div className={studio ? undefined : cn(FACE_ANALYSIS_LAYOUT.card, 'p-4 sm:p-5')}>
                <div className={studio ? 'sr-only' : 'mb-3 flex items-center justify-between sm:mb-4'}>
                  <h3 className="font-semibold text-gray-900">
                    <span className="mr-2 text-blue-600">1</span>
                    {t('upload.title')}
                  </h3>
                  {userImage && (
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                      {t('upload.uploaded')}
                    </span>
                  )}
                </div>
                <ImageUpload
                  compact={studio}
                  inputId="advisor-photo"
                  selectedFile={userImage?.file}
                  onImageSelect={(file, preview) => {
                    if (handoffPreviewUrlRef.current) {
                      URL.revokeObjectURL(handoffPreviewUrlRef.current)
                      handoffPreviewUrlRef.current = null
                    }
                    analytics.trackFaceAnalysisUpload(file.type || 'unknown', file.size, userType)
                    photoVersion.current += 1
                    setUnacknowledged(null)
                    setPortraitTaskId(null)
                    setUserImage({ file, preview })
                    setCurrentStep('analysis')
                    setTask(null)
                    setError(null)
                    setPollingTaskId(null)
                    setRecoverableTaskId(null)
                    setIsProcessing(false)
                    submitInFlightRef.current = false
                    analysisContextRef.current = null
                    const nextUrl = new URL(window.location.href)
                    nextUrl.searchParams.delete('taskId')
                    nextUrl.searchParams.delete('unlock')
                    handledQueryRef.current = null
                    window.history.replaceState(null, '', nextUrl.toString())
                  }}
                  onImageRemove={() => {
                    if (handoffPreviewUrlRef.current) {
                      URL.revokeObjectURL(handoffPreviewUrlRef.current)
                      handoffPreviewUrlRef.current = null
                    }
                    photoVersion.current += 1
                    setUnacknowledged(null)
                    setPortraitTaskId(null)
                    setUserImage(null)
                    setCurrentStep('photo')
                    setTask(null)
                    setPollingTaskId(null)
                    setRecoverableTaskId(null)
                    setIsProcessing(false)
                    submitInFlightRef.current = false
                    analysisContextRef.current = null
                    const nextUrl = new URL(window.location.href)
                    nextUrl.searchParams.delete('taskId')
                    nextUrl.searchParams.delete('unlock')
                    handledQueryRef.current = null
                    window.history.replaceState(null, '', nextUrl.toString())
                  }}
                  currentImage={userImage?.preview}
                  label={studio ? (userImage ? 'Your portrait' : 'Choose a photo') : t('upload.label')}
                  description={studio ? 'Front-facing, in even light' : t('upload.description')}
                  loading={isProcessing}
                  height="h-[176px] sm:h-[220px]"
                  iconType="user"
                />
                {userImage && (
                  <p className={studio ? 'sr-only' : 'mt-2 text-sm text-green-700 sm:mt-3'}>{t('upload.ready')}</p>
                )}
              </div>

              <div className={studio ? undefined : cn(FACE_ANALYSIS_LAYOUT.card, 'p-4 sm:p-5')}>
                <h3 className={studio ? 'sr-only' : 'mb-2 font-semibold text-gray-900'}>
                  <span className="mr-2 text-blue-600">2</span>
                  {t('analyze.title')}
                </h3>
                <p className={studio ? 'sr-only' : 'mb-3 text-sm text-gray-600 sm:mb-4'}>{t('analyze.description')}</p>
                {studio && showPhoto && !userImage && hasQuota ? (
                  <button type="button" className={cn(ui.primary, 'w-full')}
                    onClick={() => document.getElementById("advisor-photo")?.click()}>
                    Choose photo <ArrowLeft className="rotate-180" size={18} />
                  </button>
                ) : hasQuota || recoverableTaskId || canReplay ? (
                  <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={(!userImage && !recoverableTaskId) || isProcessing || (!!unacknowledged && !canReplay)}
                    className={cn(studio ? ui.primary : FACE_ANALYSIS_LAYOUT.primaryButton, 'w-full')}
                  >
                    {isProcessing ? (
                      <>
                        <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        {t('analyze.analyzing')}
                      </>
                    ) : (
                      <>
                        <ScanFace className="mr-2 h-4 w-4" />
                        {recoverableTaskId
                          ? t('loading.checkStatus')
                          : canReplay ? t('failed.retry')
                          : isCompleted ? t('analyze.again') : t('analyze.button')}
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    data-analysis-start=""
                    href={`/${locale}/pricing`}
                    className={cn(studio ? ui.primary : FACE_ANALYSIS_LAYOUT.primaryButton, 'w-full')}
                    onClick={() => analytics.trackViewPricing('face_analysis', userType, remainingTrials)}
                  >
                    {t('footer.getCredits')}
                  </Link>
                )}
                {!recoverableTaskId && <p className={studio ? ui.note : 'mt-3 flex items-center gap-1 text-xs text-gray-500'}>
                  <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                  {hasQuota
                    ? willUseIncludedAnalysisCredit
                      ? t('analyze.includedCreditNote')
                      : t('analyze.creditNote', { count: FACE_ANALYSIS_CREDIT_COST })
                    : t('footer.noCredits')}
                </p>}
                {studio && !isProcessing && !recoverableTaskId && (
                  <>
                    {hasQuota && <p className={ui.detail}>The full report is an optional purchase.</p>}
                    <Link className={cn(ui.link, 'text-sm')} href="/en/face-shape-detector">Just check my face shape for free →</Link>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {showPhoto ? (
          <div className={ui.portrait}>
            <Image src={userImage?.preview || '/assets/consumer15/self.webp'} fill unoptimized priority
              alt={userImage ? 'Your portrait' : 'Example portrait'} />
            <span className={ui.tag}>{userImage ? 'Your photo' : 'Example photo'}</span>
          </div>
        ) : (
        <div className={studio ? 'w-full' : cn('order-2 2xl:order-2', hideEmptyResultOnMobile && 'hidden lg:block')}>
          <div
            className={studio && hasResult ? undefined : cn(
              hasResult ? 'p-4 sm:p-6' : 'p-3 sm:p-5 lg:p-6',
              hasResult
                ? FACE_ANALYSIS_LAYOUT.resultPanelFilled
                : FACE_ANALYSIS_LAYOUT.resultPanelEmpty
            )}
          >
            {(isProcessing || isRestoringTask) && (
              <LoadingState message={isRestoringTask ? (reportCopy(locale)?.restoring ?? 'Restoring your report...') : t('loading.message')} />
            )}

            {!isProcessing && !isRestoringTask && recoverableTaskId && (
              <div role="status" className="flex h-full flex-col items-center justify-center p-6 text-center">
                <p className="text-sm text-gray-700">{t('loading.pendingRecovery')}</p>
              </div>
            )}

            {hasResult && task.basicResult && (
              <FaceAnalysisResult
                task={task}
                localPortrait={studio && !task.reportUnlocked && task.id === portraitTaskId ? userImage?.preview : undefined}
                onUnlock={handleUnlock}
                isUnlocking={isUnlocking}
                remainingCredits={remainingTrials}
                onCreditsChanged={() => update()}
              />
            )}

            {!isProcessing && !isRestoringTask && !task && !recoverableTaskId && (
              <div className="flex h-full flex-col items-center justify-center p-2 text-center sm:p-6">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 sm:mb-4 sm:h-20 sm:w-20">
                  <Sparkles className="h-5 w-5 text-gray-400 sm:h-10 sm:w-10" />
                </div>
                <p className="mb-1 text-sm font-medium text-gray-700 sm:mb-2 sm:text-base">{t('empty.title')}</p>
                <p className="max-w-md text-xs leading-5 text-gray-500 sm:text-sm">{t('empty.description')}</p>
              </div>
            )}

            {!isProcessing && task?.status === 'failed' && (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <p className="mb-2 font-medium text-red-600">{t('failed.title')}</p>
                <p className="mb-4 text-sm text-gray-600">{task.errorMessage || error}</p>
                <button
                  type="button"
                  onClick={handleAnalyze}
                  className={FACE_ANALYSIS_LAYOUT.secondaryButton}
                >
                  <Camera className="mr-2 h-4 w-4" />
                  {t('failed.retry')}
                </button>
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      {error && !task?.errorMessage && (
        <p className="mt-4 text-center text-sm text-red-600">{error}</p>
      )}
    </div>
  )
}

function ReportRailSkeleton() {
  return (
    <aside className="grid gap-4 lg:grid-cols-[1fr_1.2fr] 2xl:block 2xl:space-y-4">
      <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-4')}>
        <div className="h-10 animate-pulse rounded-lg bg-gray-100" />
      </div>
      <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-4 lg:row-span-2 2xl:row-span-1')}>
        <div className="space-y-3">
          <div className="h-8 animate-pulse rounded-lg bg-blue-50" />
          <div className="h-8 animate-pulse rounded-lg bg-gray-100" />
          <div className="h-8 animate-pulse rounded-lg bg-gray-100" />
          <div className="h-8 animate-pulse rounded-lg bg-gray-100" />
        </div>
      </div>
      <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'hidden p-4 lg:block')}>
        <div className="aspect-[4/5] animate-pulse rounded-lg bg-gray-100" />
      </div>
    </aside>
  )
}

function ReportSideRail({
  locale,
  studio,
  task,
  remainingTrials,
  onAnalyzeAgain,
}: {
  locale: string
  task: FaceAnalysisTaskResponse
  remainingTrials: number
  studio: boolean
  onAnalyzeAgain: () => void
}) {
  const labels = reportCopy(locale)
  const t = useTranslations('faceAnalysis')
  const nav = labels && [labels.overview, labels.analysis, labels.recommendations, labels.guide]
  const completedDate = new Date(task.createdAt).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const [activeHref, setActiveHref] = useState('#overview')

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash
      if (REPORT_NAV_ITEMS.some((item) => item.href === hash)) {
        setActiveHref(hash)
      }
    }

    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)

    if (typeof IntersectionObserver === 'undefined') {
      return () => window.removeEventListener('hashchange', syncFromHash)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]

        if (visible?.target.id) {
          setActiveHref(`#${visible.target.id}`)
        }
      },
      {
        rootMargin: '-22% 0px -68% 0px',
        threshold: 0.01,
      }
    )

    REPORT_NAV_ITEMS.forEach((item) => {
      const target = document.getElementById(item.href.slice(1))
      if (target) observer.observe(target)
    })

    return () => {
      window.removeEventListener('hashchange', syncFromHash)
      observer.disconnect()
    }
  }, [])

  if (studio) {
    return (
      <div className={ui.bar}>
        <Link href="/en/dashboard"><ArrowLeft size={16} /> My dashboard</Link>
        <details className="relative">
          <summary className="cursor-pointer py-3">Report</summary>
          <nav className={ui.reportMenu}>
            <p>{task.reportUnlocked ? 'Premium Report Unlocked' : 'Report Preview'}</p>
            <p className={ui.detail}>Completed on {completedDate} · {remainingTrials} credits left</p>
            {task.reportUnlocked && <p className={ui.detail}>Lifetime access</p>}
            {REPORT_NAV_ITEMS.filter(item => {
              if (item.href === '#overview') return true
              if (!task.reportUnlocked || !task.fullResult) return false
              if (item.href === '#face-analysis-details') return Boolean(task.fullResult.metrics?.length)
              if (item.href === '#style-guide') return Boolean(task.fullResult.styleTips?.length)
              return true
            }).map(item => (
              <a key={item.href} href={item.href} aria-current={activeHref === item.href ? 'true' : undefined}
                onClick={event => event.currentTarget.closest('details')?.removeAttribute('open')}>{item.label}</a>
            ))}
          </nav>
        </details>
        <button type="button" aria-label="Re-analyze Photo" onClick={onAnalyzeAgain}><RotateCcw size={16} /> Retake</button>
      </div>
    )
  }

  return (
    <aside className="grid gap-4 lg:grid-cols-[1fr_1.2fr] 2xl:sticky 2xl:top-24 2xl:block 2xl:space-y-4">
      <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-3 sm:p-4')}>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-950">{labels ? t('result.completed') : 'Analysis Completed'}</p>
            <p className="text-xs text-gray-500">{labels?.completed ?? 'Completed on'} {completedDate}</p>
          </div>
          <button
            type="button"
            onClick={onAnalyzeAgain}
            className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 2xl:hidden"
          >
            {labels?.retake ?? 'Retake'}
          </button>
        </div>
      </div>

      <nav className={cn(FACE_ANALYSIS_LAYOUT.card, 'hidden p-2 2xl:block')}>
        {REPORT_NAV_ITEMS.map((item, index) => {
          const isActive = activeHref === item.href
          return (
            <a
              key={item.label}
              href={item.href}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => setActiveHref(item.href)}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-blue-50 hover:text-blue-700',
                isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600'
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-semibold shadow-sm',
                  isActive ? 'text-blue-700' : 'text-gray-600'
                )}
              >
                {index + 1}
              </span>
              {nav?.[index] ?? item.label}
            </a>
          )
        })}
      </nav>

      <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'hidden p-4 2xl:block')}>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-950">{t('upload.label')}</p>
          <button
            type="button"
            onClick={onAnalyzeAgain}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            {labels?.retake ?? 'Retake'}
          </button>
        </div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-gray-100">
          {task.userImageUrl ? (
            <Image
              src={task.userImageUrl}
              unoptimized
              alt={t('result.yourPhoto')}
              fill
              className="object-cover"
              sizes="260px"
            />
          ) : (
            <div className="flex h-full items-center justify-center px-4 text-center text-xs text-gray-500">
              {task.reportUnlocked ? labels?.noPhoto : labels?.lockedPhoto}
            </div>
          )}
        </div>
        <p className="mt-3 text-center text-xs leading-5 text-gray-500">
          {t('upload.description')}
        </p>
      </div>

      <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'hidden border-blue-200 bg-blue-50/60 p-4 2xl:block')}>
        <div className="mb-3 flex items-center justify-center text-blue-600">
          <Sparkles className="h-7 w-7" />
        </div>
        <p className="text-center text-sm font-semibold text-gray-950">
          {task.reportUnlocked ? labels?.unlocked : labels?.preview}
        </p>
        <ul className="mt-3 space-y-1.5 text-left text-xs leading-5 text-gray-600">
          {[
            labels?.analysis,
            labels?.recommendations,
            labels?.guide,
            labels?.lifetime,
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-blue-600" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-lg bg-white px-3 py-2 text-center text-sm font-semibold text-gray-800 shadow-sm">
          {t('footer.remainingCredits')} {remainingTrials}
        </div>
        <button
          type="button"
          onClick={onAnalyzeAgain}
          className="mt-3 flex w-full items-center justify-center rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          {t('analyze.again')}
        </button>
      </div>
    </aside>
  )
}
