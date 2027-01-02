'use client'

/* eslint-disable @next/next/no-img-element */

import { takeComparePhoto } from '@/lib/compare-photo'
import { CheckoutFrames, checkoutInputs } from '@/components/payments/checkout-workspace'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import Image from '@/components/seo/PublicMediaImage'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import {
  Camera,
  ArrowRight,
  Plus,
  X,
  CheckCircle2,
  Info,
  ArrowUpRight,
  Check,
  Grid2X2,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { resultCopy } from './result-copy'
import { SecondFrame } from './SecondFrame'
import { idPattern } from '@/lib/tryon-edge-policy'
import { CompareLooks } from './CompareLooks'
import c from './CompareStudio.module.css'
import s from '@/components/try-on/Studio.module.css'
import { StudioBar, StudioPortrait } from '@/components/try-on/Studio'
import { downloadTryOn } from '@/components/try-on/ResultDisplay'
import { ImageUpload } from '@/components/upload/ImageUpload'
import {
  type GlassesPreset,
  DEFAULT_TOP_PICK_PRESET_IDS,
  TOP_PICK_GLASSES_PRESETS,
} from '@/config/glasses-presets'
import {
  type BatchTask,
  type BatchResult,
  type BatchTaskPreset,
  FRAME_DISPATCH_STAGGER_MS,
  sleep,
  normalizeTryOnStatus,
  createQueuedTask,
} from '@/lib/try-on/batch-types'
import { analytics } from '@/lib/analytics'
import { cn } from '@/utils/cn'
import { ContextualExperienceHandoff } from '@/components/distribution/ContextualExperienceHandoff'

interface FramePreset extends BatchTaskPreset {}

interface UploadedImage {
  file?: File
  preview: string
}

const MAX_SELECTED_FRAMES = 4
const LONG_PROCESSING_THRESHOLD_MS = 90_000

function pluralizeFrame(count: number) {
  return count === 1 ? 'Frame' : 'Frames'
}

function pluralizeCredit(count: number) {
  return count === 1 ? 'credit' : 'credits'
}

export function FrameCompareInterface({ initialRemainingCredits = 0 }: { initialRemainingCredits?: number }) {
  const params = useParams()
  const locale = (params.locale as string) || 'en'
  const copy = resultCopy(locale)
  const { data: session, status, update } = useSession()
  const remainingCredits = session?.user?.remainingTrials ?? initialRemainingCredits
  const availableFrameCredits = Math.max(0, Math.min(MAX_SELECTED_FRAMES, remainingCredits))
  const selectionLimit = availableFrameCredits
  const isSelectionCreditLimited = availableFrameCredits > 0 && availableFrameCredits < MAX_SELECTED_FRAMES
  const hasNoCredits = remainingCredits <= 0
  const [userImage, setUserImage] = useState<UploadedImage | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>(DEFAULT_TOP_PICK_PRESET_IDS)
  const [replacement, setReplacement] = useState<GlassesPreset | null>(null)
  const [preparingPhoto, setPreparingPhoto] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRetryingFailed, setIsRetryingFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [batchResult, setBatchResult] = useState<BatchResult<FramePreset> | null>(null)
  // The original look is presentation-only. Only tasks in batchResult
  // participate in polling, dispatch, retry, credit checks and settlement.
  const [firstLook, setFirstLook] = useState<BatchTask<FramePreset> | null>(null)
  const [secondId, setSecondId] = useState<string | null>(null)
  const submittingSecond = useRef(false)
  const restoredFirst = useRef(false)
  const [firstMedia, setFirstMedia] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [checkingBalance, setCheckingBalance] = useState(false)
  const [batchStartedAt, setBatchStartedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const trackedCompleteBatchIdRef = useRef<string | null>(null)
  const compareStartedAtRef = useRef<number | null>(null)
  const dismissedBatch = useRef<string | null>(null)
  const sawActiveBatchRef = useRef(false)

  useEffect(() => {
    if (status === 'loading' || window.location.hash !== '#from-try-on') return
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    const file = takeComparePhoto(session?.user?.id)
    if (!file || window.location.search || batchResult || userImage || preparingPhoto) return
    const input = document.getElementById('compare-photo') as HTMLInputElement | null
    // The binding validates the original File and yields to manual input or an active batch.
    if (input) void checkoutInputs.get(input)?.restore(file).catch(() => false)
  }, [status, session?.user?.id, batchResult, userImage, preparingPhoto])

  const checkoutFrames = useContext(CheckoutFrames)
  useEffect(() => {
    if (!checkoutFrames) return
    checkoutFrames.current = {
      ids: secondId ? [secondId] : selectedIds,
      ...(secondId && batchResult?.tasks.length === 1 && !firstLook && {
        firstLook: { taskId: batchResult.tasks[0].taskId, presetId: batchResult.tasks[0].preset.id },
        original: userImage?.file,
      }),
      restore(ids, saved) {
        if (saved) {
          const preset = TOP_PICK_GLASSES_PRESETS.find(p => p.id === saved.presetId)
          if (!preset || typeof saved.taskId !== 'string' || !idPattern.test(saved.taskId) ||
              batchResult || isSubmitting || isRetryingFailed || ids.length !== 1 ||
              ids[0] === preset.id || !TOP_PICK_GLASSES_PRESETS.some(p => p.id === ids[0])) return false
          // Reconstruct only the owner's private media path. Never trust a stored URL.
          restoredFirst.current = true
          setBatchResult({
            batchId: 'restored-' + saved.taskId, remainingCreditsBefore: 0, requiredCredits: 0,
            tasks: [{ taskId: saved.taskId, preset: { ...preset }, status: 'completed',
              resultImageUrl: '/api/try-on/' + saved.taskId + '/media/result', errorMessage: null }],
          })
          setSecondId(ids[0])
          return true
        }
        if (batchResult || isSubmitting || isRetryingFailed || ids.length > selectionLimit ||
            new Set(ids).size !== ids.length || ids.some(id => !TOP_PICK_GLASSES_PRESETS.some(p => p.id === id))) return false
        setSelectedIds(ids)
        return true
      },
    }
    return () => { checkoutFrames.current = null }
  }, [checkoutFrames, selectedIds, batchResult, isSubmitting, isRetryingFailed, selectionLimit, secondId, firstLook, userImage])

  const selectedPresets = useMemo(
    () => locale === 'en'
      ? selectedIds.flatMap(id => TOP_PICK_GLASSES_PRESETS.filter(preset => preset.id === id))
      : TOP_PICK_GLASSES_PRESETS.filter(preset => selectedIds.includes(preset.id)),
    [selectedIds, locale],
  )
  const hasEnoughCredits = remainingCredits >= selectedIds.length
  const resultBar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (batchResult?.batchId && resultBar.current && resultBar.current.getBoundingClientRect().top < 0) {
      resultBar.current.scrollIntoView({ block: 'start' })
    }
  }, [batchResult?.batchId])
  const completedCount = batchResult?.tasks.filter((task) => task.status === 'completed').length ?? 0
  const failedTasks = batchResult?.tasks.filter((task) => task.status === 'failed') ?? []
  const failedCount = failedTasks.length
  const processingCount = batchResult?.tasks.filter((task) => task.status === 'processing').length ?? 0
  const queuedCount = batchResult?.tasks.filter((task) => task.status === 'queued').length ?? 0
  const activeCount = processingCount + queuedCount
  const isBatchProcessing = activeCount > 0
  const processingElapsedMs = batchStartedAt ? now - batchStartedAt : 0
  const showLongProcessingNotice = isBatchProcessing && processingElapsedMs >= LONG_PROCESSING_THRESHOLD_MS
  const displayedTasks = batchResult ? (firstLook ? [firstLook, ...batchResult.tasks] : batchResult.tasks) : []
  const finished = displayedTasks.filter(task => task.status === 'completed' && task.resultImageUrl)
  const single = displayedTasks.length === 1 && finished.length === 1
  const resultSummary = batchResult
    ? [
        `${completedCount + (firstLook ? 1 : 0)}/${displayedTasks.length} ${copy.ready}`,
        failedCount > 0 ? `${failedCount} ${locale === 'en' ? 'failed' : copy.failed}` : null,
        processingCount > 0 ? `${processingCount} ${locale === 'en' ? 'generating' : copy.generating}` : null,
        queuedCount > 0 ? `${queuedCount} ${locale === 'en' ? 'queued' : copy.generating}` : null,
      ].filter(Boolean).join(' · ')
    : 'Ready for side-by-side comparison'
  const canSubmit = Boolean(
    userImage?.file && !preparingPhoto &&
    !batchResult &&
    selectedIds.length > 0 &&
    !isSubmitting &&
    !isRetryingFailed &&
    !isBatchProcessing &&
    hasEnoughCredits,
  )
  const canRetryFailed = Boolean(
    userImage?.file && !preparingPhoto &&
    failedCount > 0 &&
    !isSubmitting &&
    !isRetryingFailed &&
    !isBatchProcessing &&
    remainingCredits >= failedCount,
  )
  const selectedCountLabel = isSelectionCreditLimited
    ? `${selectedIds.length}/${selectionLimit} available`
    : hasNoCredits
      ? '0 available'
      : `${selectedIds.length}/${MAX_SELECTED_FRAMES} selected`
  const presetSelectionCopy = hasNoCredits
    ? 'Get credits to run frame compare'
    : isSelectionCreditLimited
      ? `Choose up to ${selectionLimit} ${pluralizeFrame(selectionLimit).toLowerCase()} with your current credits`
      : 'Choose frames to compare'
  const tryButtonCount = selectedIds.length || selectionLimit || MAX_SELECTED_FRAMES
  const tryButtonCopy = hasNoCredits ? 'Get Credits' : `Try ${tryButtonCount} ${pluralizeFrame(tryButtonCount)}`

  useEffect(() => {
    if (batchResult || isSubmitting || isRetryingFailed || isBatchProcessing) return

    setSelectedIds((current) => {
      if (current.length <= availableFrameCredits) return current
      return current.slice(0, availableFrameCredits)
    })
  }, [availableFrameCredits, batchResult, isBatchProcessing, isRetryingFailed, isSubmitting])

  useEffect(() => {
    if (!batchResult || processingCount === 0) return

    let cancelled = false

    const pollProcessingTasks = async () => {
      const updates = await Promise.all(
        batchResult.tasks
          .filter((task) => task.status === 'processing' && !task.taskId.startsWith('queued-') && !task.taskId.includes('-failed'))
          .map(async (task) => {
            try {
              const response = await fetch('/api/try-on/poll', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ taskId: task.taskId }),
              })
              const payload = await response.json()
              if (!response.ok || !payload.success) return null

              return {
                taskId: task.taskId,
                status: normalizeTryOnStatus(payload.data?.status),
                resultImageUrl: payload.data?.resultImageUrl ?? task.resultImageUrl ?? null,
                errorMessage: payload.data?.error ?? payload.data?.errorMessage ?? task.errorMessage ?? null,
              }
            } catch {
              return null
            }
          }),
      )

      if (cancelled) return

      const validUpdates = updates.filter(Boolean) as Array<Partial<BatchTask<FramePreset>> & { taskId: string }>
      if (validUpdates.length === 0) return

      setBatchResult((current) => {
        if (!current) return current
        return {
          ...current,
          tasks: current.tasks.map((task) => {
            const update = validUpdates.find((item) => item.taskId === task.taskId)
            return update ? { ...task, ...update } : task
          }),
        }
      })
    }

    const intervalId = window.setInterval(pollProcessingTasks, 7000)
    void pollProcessingTasks()

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [batchResult, processingCount])

  useEffect(() => {
    if (activeCount > 0) {
      sawActiveBatchRef.current = true
    }
  }, [activeCount])

  useEffect(() => {
    if (!batchResult || activeCount > 0) return
    // A retry shares its batch ID. Refresh the balance for each finished
    // attempt without counting another comparison in analytics.
    if (trackedCompleteBatchIdRef.current === batchResult.batchId) {
      if (sawActiveBatchRef.current) {
        sawActiveBatchRef.current = false
        void update()
      }
      return
    }
    // Skip recovered already-complete batches that this session never ran.
    if (!compareStartedAtRef.current && !sawActiveBatchRef.current) return

    trackedCompleteBatchIdRef.current = batchResult.batchId
    const processingTimeMs = compareStartedAtRef.current
      ? Date.now() - compareStartedAtRef.current
      : batchStartedAt
        ? Date.now() - batchStartedAt
        : 0
    compareStartedAtRef.current = null
    sawActiveBatchRef.current = false

    // Follow-on batches are not additional entries into the original funnel.
    if (firstLook) {
      if (failedCount) analytics.trackCustomEvent('compare_second_failed', { product_path: 'frame_compare' })
      void update()
      return
    }
    analytics.trackFrameCompareComplete({
      frameCount: batchResult.tasks.length,
      completedCount,
      failedCount,
      processingTimeMs,
    })
    if (single) {
      analytics.trackCustomEvent('compare_first_ready', { product_path: 'frame_compare' })
      setCheckingBalance(true)
      void update().catch(() => null).finally(() => setCheckingBalance(false))
    } else {
      void update()
    }
  }, [activeCount, batchResult, batchStartedAt, completedCount, failedCount, firstLook, single, update])

  const pairTracked = useRef<string | null>(null)

  useEffect(() => {
    if (!isBatchProcessing) return

    const intervalId = window.setInterval(() => {
      setNow(Date.now())
    }, 15000)

    return () => window.clearInterval(intervalId)
  }, [isBatchProcessing])

  useEffect(() => {
    if (batchResult || isSubmitting || isRetryingFailed) return

    let cancelled = false

    const recoverCurrentBatch = async () => {
      try {
        const response = await fetch('/api/try-on/glasses/compare/current')
        const payload = await response.json()
        if (!response.ok || !payload.success || !payload.data || cancelled || restoredFirst.current) return

        const recoveredBatch = {
          ...payload.data,
          tasks: payload.data.tasks.map((task: BatchTask<FramePreset>) => ({
            ...task,
            status: normalizeTryOnStatus(task.status),
          })),
        } as BatchResult<FramePreset>

        if (recoveredBatch.batchId === dismissedBatch.current) return
        setBatchResult(recoveredBatch)
        setSelectedIds(recoveredBatch.tasks.map((task) => task.preset.id).filter(Boolean))

        if (recoveredBatch.userImageUrl) {
          setUserImage({ preview: recoveredBatch.userImageUrl })
        }

        const startedAt = recoveredBatch.startedAt ? new Date(recoveredBatch.startedAt).getTime() : Date.now()
        setBatchStartedAt(Number.isFinite(startedAt) ? startedAt : Date.now())
        setNow(Date.now())
      } catch {
        // Recovery is opportunistic; a fresh compare can still be started.
      }
    }

    void recoverCurrentBatch()

    return () => {
      cancelled = true
    }
  }, [batchResult, isSubmitting, isRetryingFailed])

  const togglePreset = (presetId: string) => {
    setError(null)
    setSelectedIds((current) => {
      if (current.includes(presetId)) {
        return current.filter((id) => id !== presetId)
      }
      if (locale === 'en' && selectionLimit === 1) return [presetId]
      if (current.length >= selectionLimit) {
        return current
      }
      return [...current, presetId]
    })
  }

  const handleSubmit = async () => {
    if (!userImage?.file || selectedIds.length === 0 || isSubmitting || isBatchProcessing || isRetryingFailed || batchResult) return
    if (!hasEnoughCredits) {
      setError(
        `You have ${remainingCredits} ${pluralizeCredit(remainingCredits)}. Select fewer frames or get credits for the full comparison.`,
      )
      return
    }

    setIsSubmitting(true)
    setError(null)
    setBatchResult(null)
    trackedCompleteBatchIdRef.current = null
    compareStartedAtRef.current = Date.now()
    analytics.trackFrameCompareStart(selectedIds.length, remainingCredits)

    try {
      const formData = new FormData()
      formData.append('framePresetIds', JSON.stringify(selectedIds))

      const response = await fetch('/api/try-on/glasses/compare', {
        method: 'POST',
        body: formData,
      })
      const payload = await response.json()

      if (!response.ok || !payload.success) {
        throw new Error(payload.error || 'Frame compare failed')
      }

      const batch = {
        ...payload.data,
        tasks: payload.data.presets.map((preset: FramePreset, index: number) =>
          createQueuedTask(payload.data.batchId, preset, index)
        ),
      } as BatchResult<FramePreset>

      setBatchResult(batch)
      setBatchStartedAt(Date.now())
      setNow(Date.now())
      await dispatchFrames({
        batchId: payload.data.batchId,
        presets: payload.data.presets,
        batchSize: payload.data.presets.length,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Frame compare failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const dispatchFrames = async ({
    batchId,
    presets,
    batchSize,
  }: {
    batchId: string
    presets: Array<FramePreset & { batchIndex?: number }>
    batchSize: number
  }) => {
    if (!userImage?.file) return

    for (let index = 0; index < presets.length; index += 1) {
      if (index > 0) {
        await sleep(FRAME_DISPATCH_STAGGER_MS)
      }

      const preset = presets[index]
      const batchIndex = typeof preset.batchIndex === 'number' ? preset.batchIndex : index

      try {
        const formData = new FormData()
        formData.append('userImage', userImage.file)
        formData.append('framePresetId', preset.id)
        formData.append('batchId', batchId)
        formData.append('batchSize', String(batchSize))
        formData.append('batchIndex', String(batchIndex))

        const response = await fetch('/api/try-on/glasses/compare/frame', {
          method: 'POST',
          body: formData,
        })
        const payload = await response.json()

        if (!response.ok || !payload.success) {
          throw new Error(payload.error || `Failed to submit ${preset.name}`)
        }

        const dispatchedTask = {
          ...payload.data.task,
          status: normalizeTryOnStatus(payload.data.task.status),
        } as BatchTask<FramePreset>

        setBatchResult((current) => {
          if (!current) return current
          return {
            ...current,
            tasks: current.tasks.map((task) => (
              task.preset.id === preset.id ? dispatchedTask : task
            )),
          }
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : `Failed to submit ${preset.name}`
        const failedTask: BatchTask<FramePreset> = {
          ...createQueuedTask(batchId, preset, batchIndex),
          status: 'failed',
          errorMessage: message,
        }

        setBatchResult((current) => {
          if (!current) return current
          return {
            ...current,
            tasks: current.tasks.map((task) => (
              task.preset.id === preset.id ? failedTask : task
            )),
          }
        })
      }
    }
  }

  const submitSecond = async () => {
    if (firstMedia !== 'ready' || !single || !userImage?.file || !secondId || secondId === finished[0].preset.id ||
        submittingSecond.current || checkingBalance || hasNoCredits || isSubmitting || isRetryingFailed) return
    submittingSecond.current = true
    setIsSubmitting(true)
    setError(null)
    try {
      // A new one-item batch keeps retries idempotent under the existing batch:preset key.
      const body = new FormData()
      body.append('framePresetIds', JSON.stringify([secondId]))
      const response = await fetch('/api/try-on/glasses/compare', { method: 'POST', body })
      const payload = await response.json()
      const next = payload.data
      if (!response.ok || !payload.success || !next?.batchId || next.presets?.length !== 1 ||
          next.presets[0]?.id !== secondId) {
        if (response.status === 403) await update()
        throw new Error()
      }
      setFirstLook(finished[0])
      setSecondId(null)
      setBatchResult({ ...next, tasks: [createQueuedTask(next.batchId, next.presets[0], 0)] })
      setBatchStartedAt(Date.now())
      compareStartedAtRef.current = Date.now()
      analytics.trackCustomEvent('compare_second_submitted', { product_path: 'frame_compare', frame_count: 1 })
      await dispatchFrames({ batchId: next.batchId, batchSize: 1, presets: next.presets })
    } catch {
      analytics.trackCustomEvent('compare_second_failed', { product_path: 'frame_compare' })
      setError(copy.failed)
    } finally {
      submittingSecond.current = false
      setIsSubmitting(false)
    }
  }

  const handleRetryFailed = async () => {
    if (!userImage?.file || !batchResult || failedCount === 0) {
      setError('Please upload your photo again to retry failed frames.')
      return
    }
    if (remainingCredits < failedCount) {
      setError(`You need ${failedCount} credits to retry failed frames.`)
      return
    }

    setIsRetryingFailed(true)
    setError(null)

    try {
      const batchId = batchResult.batchId
      const retryPresets = failedTasks.map((task, index) => ({
        ...task.preset,
        batchIndex: index,
      }))

      setBatchResult((current) => {
        if (!current) return current
        return {
          ...current,
          tasks: current.tasks.map((task) => {
            const retryPreset = retryPresets.find((preset) => preset.id === task.preset.id)
            return retryPreset ? createQueuedTask(batchId, retryPreset, retryPreset.batchIndex) : task
          }),
        }
      })
      setBatchStartedAt(Date.now())
      setNow(Date.now())
      await dispatchFrames({
        batchId,
        presets: retryPresets,
        batchSize: batchResult.tasks.length,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed')
    } finally {
      setIsRetryingFailed(false)
    }
  }

  const resetResults = () => {
    if (batchResult) dismissedBatch.current = batchResult.batchId
    setFirstMedia('loading')
    setFirstLook(null)
    setSecondId(null)
    restoredFirst.current = false
    setBatchResult(null)
    setError(null)
    setBatchStartedAt(null)
  }

  const photoInput = (
    <ImageUpload
              selectedFile={userImage?.file} onPreparing={setPreparingPhoto}
              compact={locale === 'en'} inputId="compare-photo"
              currentImage={userImage?.preview}
              loading={isSubmitting || isBatchProcessing || isRetryingFailed}
              onImageSelect={(file, preview) => {
                setUserImage({ file, preview })
                if (!batchResult) resetResults()
              }}
              onImageRemove={() => {
                setUserImage(null)
                if (!batchResult) resetResults()
              }}
              label="Your photo"
              description="Clear front-facing photo"
              height="h-[300px]"
              iconType="user"
            />
  )
  const messages = (
    <>
          {showLongProcessingNotice && (
            <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
              <p className="font-semibold">Still generating</p>
              <p className="mt-1 text-blue-700">
                Some frames can take a few minutes. You can keep this page open, or check completed results later in{' '}
                <Link href={`/${locale}/dashboard/history`} className="font-bold underline">
                  Dashboard History
                </Link>
                .
              </p>
            </div>
          )}

          {batchResult?.recovered && !userImage?.file && (
            <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
              Recovered your comparison after refresh. Results will keep updating here; upload the photo
              again if you want to retry failed frames or start a new comparison.
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <div>
                <p className="font-semibold">{error}</p>
                {(!batchResult && !hasEnoughCredits) && (
                  <Link href={`/${locale}/pricing`} data-required-credits={selectedIds.length || 1} className="mt-1 inline-block font-bold text-red-800 underline">
                    Get credits
                  </Link>
                )}
              </div>
            </div>
          )}

    </>
  )

  if (locale === 'en' || batchResult) {
    const choosePhoto = () => document.getElementById('compare-photo')?.click()
    const busy = isBatchProcessing || isSubmitting || isRetryingFailed
    const count = selectedIds.length
    const countLabel = hasNoCredits ? 'Up to 4 frames' : `${count} of ${selectionLimit} selected`
    const slots = Array.from({ length: selectionLimit }, (_, index) => selectedPresets[index])
    const renderPick = (preset: GlassesPreset) => (
      <button key={preset.id} type="button" aria-label={`Remove ${preset.name}`} disabled={busy}
        className={c.frame} onClick={() => togglePreset(preset.id)}>
        <img src={`/${preset.assetPath}`} alt="" />
        <X size={16} aria-hidden="true" />
        <span>{preset.name}</span>
      </button>
    )
    // Checkout reads the named images and selected class only from this grid.
    const showFrame = (preset: GlassesPreset) => {
      const selected = selectedIds.includes(preset.id)
      const replace = !selected && count === selectionLimit && selectionLimit > 1
      return (
        <button key={preset.id} type="button" aria-pressed={selected}
          aria-haspopup={replace ? 'dialog' : undefined}
          className={cn(c.frame, selected && 'border-blue-500')}
          disabled={busy || hasNoCredits}
          onClick={() => replace ? setReplacement(preset) : togglePreset(preset.id)}>
          <img src={`/${preset.assetPath}`} alt={`${preset.name} glasses`} aria-hidden="true" />
          {selected && <CheckCircle2 size={18} />}
          {preset.name}
        </button>
      )
    }
    const available = `${remainingCredits} ${pluralizeCredit(remainingCredits)} available`
    const submit = hasNoCredits ? (
      <Link href="/en/pricing" data-required-credits={1} className={s.button}>Get Credits <ArrowRight size={18} /></Link>
    ) : !userImage?.file ? (
      <button type="button" onClick={choosePhoto} className={s.button}>Choose my photo <ArrowRight size={18} /></button>
    ) : (
      <button type="button" disabled={!canSubmit} className={s.button} onClick={handleSubmit}>
        {isSubmitting ? 'Generating…' : count ? tryButtonCopy : 'Select a frame'}
        {count > 0 && !busy && <span>· {count} {pluralizeCredit(count)}</span>}
        <ArrowRight size={18} />
      </button>
    )
    return (
      <main className={s.workspace} data-preview-active={Boolean(batchResult || busy) || undefined}>
        {locale !== 'en' ? (
          <div className={s.bar} ref={resultBar}>
            <Link href={`/${locale}/try-on/glasses`}>← {copy.back}</Link>
          </div>
        ) : <StudioBar resultId={batchResult?.batchId} back="/en/try-on/glasses" help="Upload a clear portrait without glasses. You can compare up to four frames. Select a highlighted frame to remove it. When full, choose another frame to replace a pick. Each successful preview uses one credit." />}
        {batchResult ? (
          <>
            <section className={cn(s.stage, c.cover)}
              onLoadCapture={e => {
                if (single && e.target instanceof HTMLImageElement && e.target.getAttribute('src') === finished[0].resultImageUrl) {
                  setFirstMedia('ready')
                } else if (firstLook && finished.length === 2 && pairTracked.current !== batchResult.batchId &&
                    e.target instanceof HTMLImageElement && e.target.getAttribute('src') === finished[1].resultImageUrl &&
                    !e.target.closest('dialog')) {
                  pairTracked.current = batchResult.batchId
                  analytics.trackCustomEvent('compare_pair_ready', { product_path: 'frame_compare', frame_count: 2 })
                }
              }}
              onErrorCapture={e => {
                if (single && e.target instanceof HTMLImageElement && e.target.getAttribute('src') === finished[0].resultImageUrl) {
                  setFirstMedia('failed')
                }
              }}>
              <div className={s.copy}>
                <p className={s.kicker}>{copy.compare}</p>
                <h1 className={s.title}>{busy ? (locale === 'en' ? 'Creating your looks…' : copy.generating) : !finished.length ? (locale === 'en' ? 'Review your frames.' : copy.failed) :
                  finished.length === 1 ? copy.single : copy.title}</h1>
                <p className={s.lead} role="status">{resultSummary}</p>
                {messages}
                {finished.length > 0 && (
                  <>
                    <p className={s.lead}>{copy.hint}</p>
                    {single && firstMedia === 'failed' && <p role="alert">{copy.failed}</p>}
                    {single && !busy && firstMedia === 'ready' && (
                      <>
                        <SecondFrame locale={locale} first={finished[0].preset.id} choice={secondId}
                          select={id => {
                            if (id === secondId) return
                            setSecondId(id)
                            setError(null)
                            if (secondId) return
                            analytics.trackCustomEvent(id ? 'compare_second_selected' : 'compare_second_opened',
                              { product_path: 'frame_compare', needs_credit: hasNoCredits })
                          }}
                          hasCredit={!hasNoCredits} hasPhoto={!!userImage?.file}
                          disabled={checkingBalance || preparingPhoto || status === 'loading'}
                          submit={submitSecond} />
                        {secondId !== null && !userImage?.file && photoInput}
                      </>
                    )}
                    <button type="button" className={single && firstMedia === 'ready' ? s.secondary : s.button} onClick={async () => {
                      for (const task of finished) {
                        if (task.resultImageUrl) await downloadTryOn(task.resultImageUrl, task.taskId)
                      }
                    }}>
                      {locale !== 'en' ? (finished.length === 1 ? copy.download : copy.all) : finished.length === 1 ? 'Download look' : finished.length === 2 ? 'Download both' : copy.all}
                    </button>
                    <p className={s.note}><Info size={16} />{copy.free}</p>
                  </>
                )}
                {!busy && (
                  <>
                    {failedCount > 0 && (
                      <>
                        {remainingCredits < failedCount && <Link className={s.link} data-required-credits={failedCount} href={`/${locale}/pricing`}>{copy.add}</Link>}
                        {!userImage?.file && photoInput}
                        <button type="button" className={s.secondary} onClick={handleRetryFailed} disabled={!canRetryFailed}>
                          {copy.retry} ({failedCount}){locale === 'en' && ` · ${failedCount} ${pluralizeCredit(failedCount)}`}
                        </button>
                      </>
                    )}
                    <div className={s.actions}>
                      <button type="button" className={s.secondary} disabled={busy} onClick={resetResults}>{copy.again}</button>
                      <Link href={`/${locale}/dashboard/history`} className={s.link}>{copy.history}</Link>
                    </div>
                  </>
                )}
              </div>
              <CompareLooks tasks={displayedTasks} locale={locale} />
            </section>
            {!busy && <div className={s.inner}><ContextualExperienceHandoff locale={locale} placement="compare" /></div>}
          </>
        ) : (
          <>
            <section className={s.stage}>
              <div className={s.copy}>
                <p className={s.kicker}>Compare frames</p>
                <h1 className={s.title}>{selectionLimit === 1 ? 'Try one to start.' : 'Compare your picks.'}</h1>
                {messages}
                <div hidden={Boolean(userImage?.file && !preparingPhoto)}>{photoInput}</div>
                {!hasNoCredits && (
                  <div className={c.featured} role="group" aria-label="Selected frames">
                    {slots.map((preset, index) => preset ? renderPick(preset) : (
                      <a key={index} className={cn(c.frame, c.empty)} href="#all-frames">
                        <Plus size={24} aria-hidden="true" /> Choose a frame
                      </a>
                    ))}
                  </div>
                )}
                <div className={c.between} aria-live="polite">
                  <span>{countLabel}</span><strong>{available}</strong>
                </div>
                <a className={s.link} href="#all-frames">See all {TOP_PICK_GLASSES_PRESETS.length} built-in frames <ArrowUpRight size={17} /></a>
                {submit}
                <p className={s.note}><Info size={16} />Each successful preview uses 1 credit.</p>
              </div>
              <StudioPortrait photo={userImage?.preview} change={choosePhoto}
                remove={busy || preparingPhoto ? undefined : () => {
                  const input = document.getElementById('compare-photo') as HTMLInputElement | null
                  if (input) input.value = ''
                  setUserImage(null)
                  setError(null)
                }} />
            </section>
            <section id="all-frames" className={cn(s.inner, 'mb-16 scroll-mt-24')}>
              <h2 className={s.subtitle}>All {TOP_PICK_GLASSES_PRESETS.length} <em>frames.</em></h2>
              <p className={cn(s.note, 'mt-4')}>
                {hasNoCredits ? 'Get credits to run frame compare.' : 'Each successful preview uses 1 credit.'}
              </p>
              {!hasNoCredits && (
                <div className={c.tray} role="group" aria-label="Current selection">
                  <strong>{count}/{selectionLimit} selected</strong>
                  <div className={c.thumbs}>{selectedPresets.map(renderPick)}</div>
                  <button type="button" className={s.link} disabled={busy || !count}
                    onClick={() => { setError(null); setSelectedIds([]) }}>Clear</button>
                </div>
              )}
              <div className={c.grid}>{TOP_PICK_GLASSES_PRESETS.map(showFrame)}</div>
              {replacement && (
                <ReplaceFrameDialog incoming={replacement} picks={selectedPresets}
                  onCancel={() => setReplacement(null)}
                  onReplace={id => {
                    setError(null)
                    setSelectedIds(current => current.map(old => old === id ? replacement.id : old))
                    setReplacement(null)
                  }} />
              )}
              <div className={s.actions}>
                {submit}
                {!hasNoCredits && <Link className={s.secondary} data-required-credits={MAX_SELECTED_FRAMES} href="/en/pricing">Add credits</Link>}
              </div>
            </section>
          </>
        )}
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-7 flex flex-col gap-4 border-b border-gray-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="inline-flex items-center gap-2 text-base font-bold tracking-normal text-gray-950">
            <Grid2X2 className="h-4 w-4 text-blue-600" />
            Compare Glasses Frames
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm font-normal text-gray-600">
            Pick up to 4 built-in frames and generate a clean side-by-side try-on comparison.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm">
          <span className="rounded-md bg-gray-100 px-2 py-1 font-semibold text-gray-700">Credits</span>
          <span className="font-bold text-gray-950">{remainingCredits}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[410px_minmax(0,1fr)]">
        <section className="space-y-4">
          <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                1
              </span>
              <h2 className="text-base font-bold text-gray-950">Your Photo</h2>
            </div>
            {photoInput}
          </div>

          <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                  2
                </span>
                <h2 className="text-base font-bold text-gray-950">Preset Frames</h2>
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                {selectedCountLabel}
              </span>
            </div>
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-gray-600">{presetSelectionCopy}</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([])
                  if (!batchResult) resetResults()
                }}
                disabled={isBatchProcessing || isRetryingFailed}
                className="font-semibold text-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:text-gray-400"
              >
                Clear
              </button>
            </div>
            {(isSelectionCreditLimited || hasNoCredits) && (
              <div
                className={cn(
                  'mb-3 rounded-lg border px-3 py-2.5 text-sm',
                  hasNoCredits
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-blue-200 bg-blue-50 text-blue-800',
                )}
              >
                {hasNoCredits ? (
                  <p>
                    You do not have credits available.{' '}
                    <Link href={`/${locale}/pricing`} data-required-credits={1} className="font-bold underline">
                      Get credits
                    </Link>{' '}
                    to run a frame comparison.
                  </p>
                ) : (
                  <p>
                    You have {remainingCredits} {pluralizeCredit(remainingCredits)}, so this compare can run{' '}
                    {selectionLimit} {pluralizeFrame(selectionLimit).toLowerCase()} now.{' '}
                    <Link href={`/${locale}/pricing`} data-required-credits={MAX_SELECTED_FRAMES} className="font-bold underline">
                      Get credits
                    </Link>{' '}
                    for the full 4-frame comparison.
                  </p>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
              {TOP_PICK_GLASSES_PRESETS.map((preset) => {
                const selected = selectedIds.includes(preset.id)
                const lockedOut = !selected && selectedIds.length >= selectionLimit
                const disabled = isBatchProcessing || isRetryingFailed || lockedOut
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      togglePreset(preset.id)
                      if (!batchResult) resetResults()
                    }}
                    disabled={disabled}
                    className={cn(
                      'relative rounded-lg border bg-white p-3 text-left transition-all hover:border-blue-300 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-45',
                      selected ? 'border-blue-500 ring-2 ring-blue-100' : 'border-gray-200',
                    )}
                  >
                    {selected && (
                      <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div className="mb-2 flex h-16 items-center justify-center rounded-md bg-gray-50">
                      <Image
                        src={`/${preset.assetPath}`}
                        staticOnly
                        alt={`${preset.name} glasses`}
                        width={120}
                        height={64}
                        className="max-h-12 w-auto object-contain"
                      />
                    </div>
                    <div className="truncate text-center text-sm font-semibold text-gray-900">{preset.name}</div>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                3
              </span>
              <div>
                <h2 className="text-base font-bold text-gray-950">Try-On Results</h2>
                <p className="text-sm text-gray-500">
                  {resultSummary}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {isSubmitting || isBatchProcessing || isRetryingFailed ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isRetryingFailed ? 'Retrying...' : isBatchProcessing ? 'Generating...' : tryButtonCopy}
            </button>
          </div>

          {messages}
          <div className="grid min-h-[560px] gap-4 sm:grid-cols-2">
              {(selectedPresets.length ? selectedPresets : TOP_PICK_GLASSES_PRESETS.slice(0, 4)).map((preset) => (
                <div
                  key={preset.id}
                  className="flex min-h-[260px] flex-col overflow-hidden rounded-lg border border-dashed border-gray-200 bg-gray-50"
                >
                  <div className="flex flex-1 items-center justify-center p-6">
                    {userImage ? (
                      <div className="relative h-full max-h-[260px] w-full overflow-hidden rounded-lg bg-white">
                        <img
                          src={userImage.preview}
                          alt="Uploaded preview"
                          className="h-full w-full object-cover opacity-70 grayscale"
                        />
                      </div>
                    ) : (
                      <div className="text-center text-gray-400">
                        <Camera className="mx-auto mb-3 h-9 w-9" />
                        <p className="text-sm font-semibold">Upload a photo</p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3">
                    <span className="text-sm font-bold text-gray-900">{preset.name}</span>
                    <Image
                      src={`/${preset.assetPath}`}
                      staticOnly
                      alt={`${preset.name} glasses`}
                      width={86}
                      height={42}
                      className="h-8 w-auto object-contain"
                    />
                  </div>
                </div>
              ))}
            </div>
        </section>
      </div>
    </main>
  )
}

function ReplaceFrameDialog({ incoming, picks, onCancel, onReplace }: {
  incoming: GlassesPreset
  picks: GlassesPreset[]
  onCancel: () => void
  onReplace: (id: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby="replace-title" className={c.replace} onCancel={onCancel}>
      <h3 id="replace-title">Which frame should {incoming.name} replace?</h3>
      <div className={c.featured}>
        {picks.map(preset => (
          <button key={preset.id} type="button" className={c.frame} onClick={() => onReplace(preset.id)}>
            <img src={`/${preset.assetPath}`} alt="" />
            {preset.name}
          </button>
        ))}
      </div>
      <button className={s.link} type="button" onClick={onCancel}>Cancel</button>
    </dialog>
  )
}
