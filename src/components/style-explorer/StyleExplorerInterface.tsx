'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Glasses,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Share2,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react'
import OptimizedImage from '@/components/OptimizedImage'
import { StudioBar } from '@/components/try-on/Studio'
import studio from '@/components/try-on/Studio.module.css'
import styles from './Explorer.module.css'
import { ImageUpload } from '@/components/upload/ImageUpload'
import {
  STYLE_EXPLORER_GLASSES_PRESETS,
  getTopPickPresetById,
  type GlassesPreset,
  type StyleIntent,
  type StyleOccasion,
} from '@/config/glasses-presets'
import { analytics } from '@/lib/analytics'
import { selectStyleExplorerFrames } from '@/lib/style-explorer/frame-selector'
import { getStyleLookCopy } from '@/lib/style-explorer/look-copy'
import type {
  StyleExplorerCategoryFilter,
  StyleLookCopy,
} from '@/lib/style-explorer/types'
import {
  type BatchTask,
  type BatchResult,
  type BatchTaskPreset,
  FRAME_DISPATCH_STAGGER_MS,
  sleep,
  normalizeTryOnStatus,
  createQueuedTask,
} from '@/lib/try-on/batch-types'
import { cn } from '@/utils/cn'
import { ContextualExperienceHandoff } from '@/components/distribution/ContextualExperienceHandoff'
import { downloadImage, generateResultFilename, shareOrCopy } from '@/utils/download'

interface FramePreset extends BatchTaskPreset {}

interface UploadedImage {
  file?: File
  preview: string
  source?: 'face-analysis' | 'upload'
}

type SourcePhotoStatus = 'idle' | 'waiting' | 'loading' | 'restored' | 'error' | 'dismissed' | 'overridden'

interface StyleExplorerInterfaceProps {
  initialRemainingCredits?: number
  faceAnalysisTaskId?: string | null
}

const STYLE_OPTIONS: Array<{ value: StyleIntent; label: string }> = [
  { value: 'professional', label: 'Professional' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'classic', label: 'Classic' },
  { value: 'creative', label: 'Creative' },
  { value: 'bold', label: 'Bold' },
  { value: 'vacation', label: 'Vacation' },
]

const CATEGORY_OPTIONS: Array<{ value: StyleExplorerCategoryFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'optical', label: 'Optical' },
  { value: 'sunglasses', label: 'Sunglasses' },
]

const OCCASION_OPTIONS: Array<{ value: StyleOccasion; label: string }> = [
  { value: 'everyday', label: 'Everyday' },
  { value: 'work', label: 'Work' },
  { value: 'weekend', label: 'Weekend' },
  { value: 'outdoor', label: 'Outdoor' },
]

export function StyleExplorerInterface({
  initialRemainingCredits = 0,
  faceAnalysisTaskId = null,
}: StyleExplorerInterfaceProps) {
  const params = useParams()
  const locale = (params.locale as string) || 'en'
  const isStudio = locale === 'en'
  const { data: session, update } = useSession()
  const remainingCredits = session?.user?.remainingTrials ?? initialRemainingCredits
  const [userImage, setUserImage] = useState<UploadedImage | null>(null)
  const [styleIntent, setStyleIntent] = useState<StyleIntent>('minimal')
  const [category, setCategory] = useState<StyleExplorerCategoryFilter>('all')
  const [occasion, setOccasion] = useState<StyleOccasion>('work')
  const [recommendationIds, setRecommendationIds] = useState<string[]>(() =>
    selectStyleExplorerFrames({ styleIntent: 'minimal', category: 'all', occasion: 'work', limit: 4 })
      .map((item) => item.presetId),
  )
  const [batch, setBatch] = useState<BatchResult<FramePreset> | null>(null)
  const [preparingPhoto, setPreparingPhoto] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null)
  const [detailTask, setDetailTask] = useState<BatchTask<FramePreset> | null>(null)
  const [shareNotice, setShareNotice] = useState<string | null>(null)
  const [batchRecoveryComplete, setBatchRecoveryComplete] = useState(false)
  const [sourcePhotoStatus, setSourcePhotoStatus] = useState<SourcePhotoStatus>(
    faceAnalysisTaskId ? 'waiting' : 'idle',
  )
  const dismissedBatch = useRef<string | null>(null)
  const sourcePhotoAttemptRef = useRef<string | null>(null)
  const sourcePreviewUrlRef = useRef<string | null>(null)

  const recommendedPresets = useMemo(
    () => recommendationIds.map(getTopPickPresetById).filter(Boolean) as GlassesPreset[],
    [recommendationIds],
  )
  const completedCount = batch?.tasks.filter((task) => task.status === 'completed').length ?? 0
  const failedTasks = batch?.tasks.filter((task) => task.status === 'failed') ?? []
  const activeCount = batch?.tasks.filter((task) => task.status === 'queued' || task.status === 'processing').length ?? 0
  const isLocked = isSubmitting || isRetrying || activeCount > 0
  const canGenerate = Boolean(userImage?.file && !preparingPhoto && !batch && recommendationIds.length === 4 && remainingCredits >= 4 && !isLocked)
  const isSourcePhotoLoading = sourcePhotoStatus === 'waiting' || sourcePhotoStatus === 'loading'

  const releaseSourcePreview = useCallback(() => {
    if (!sourcePreviewUrlRef.current) return
    URL.revokeObjectURL(sourcePreviewUrlRef.current)
    sourcePreviewUrlRef.current = null
  }, [])

  const recommend = (
    nextStyle = styleIntent,
    nextCategory = category,
    nextOccasion = occasion,
    exclusions: string[] = [],
    pins: string[] = [],
  ) => {
    const ids = selectStyleExplorerFrames({
      styleIntent: nextStyle,
      category: nextCategory,
      occasion: nextOccasion,
      limit: 4,
      exclusionIds: exclusions,
      pinnedPresetIds: pins,
    }).map((item) => item.presetId)
    setRecommendationIds(ids)
    analytics.trackStyleExplorerFramesRecommended({
      styleIntent: nextStyle,
      category: nextCategory,
      occasion: nextOccasion,
      presetIds: ids,
    })
  }

  useEffect(() => {
    analytics.trackStyleExplorerViewed()
  }, [])

  useEffect(() => () => {
    if (sourcePreviewUrlRef.current) URL.revokeObjectURL(sourcePreviewUrlRef.current)
  }, [])

  useEffect(() => {
    if (!batch || activeCount === 0) return
    let cancelled = false

    const poll = async () => {
      const updates = await Promise.all(batch.tasks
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
        }))

      if (cancelled) return
      const valid = updates.filter(Boolean) as Array<Partial<BatchTask<FramePreset>> & { taskId: string }>
      if (!valid.length) return
      setBatch((current) => current ? ({
        ...current,
        tasks: current.tasks.map((task) => {
          const next = valid.find((item) => item.taskId === task.taskId)
          return next ? { ...task, ...next } : task
        }),
      }) : current)
    }

    const interval = window.setInterval(poll, 7000)
    void poll()
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [activeCount, batch])

  useEffect(() => {
    if (!batch || activeCount !== 0) return
    void update()
    const failed = batch.tasks.filter((task) => task.status === 'failed').length
    analytics.trackStyleExplorerGenerationFinished({
      batchId: batch.batchId,
      completedCount,
      failedCount: failed,
    })
  }, [activeCount, batch, completedCount, update])

  useEffect(() => {
    if (batch || isSubmitting || isRetrying) {
      setBatchRecoveryComplete(true)
      return
    }
    let cancelled = false

    const recover = async () => {
      try {
        const response = await fetch('/api/try-on/glasses/style-explorer/current')
        const payload = await response.json()
        if (!response.ok || !payload.success || !payload.data || cancelled) return
        const recovered = {
          ...payload.data,
          tasks: payload.data.tasks.map((task: BatchTask<FramePreset>) => ({ ...task, status: normalizeTryOnStatus(task.status) })),
        } as BatchResult<FramePreset>
        if (dismissedBatch.current === recovered.batchId) return
        setBatch(recovered)
        setRecommendationIds(recovered.tasks.map((task) => task.preset.id))
        if (recovered.userImageUrl) setUserImage({ preview: recovered.userImageUrl })
        if (payload.data.styleIntent) setStyleIntent(payload.data.styleIntent)
        if (payload.data.occasion) setOccasion(payload.data.occasion)
        if (payload.data.category) setCategory(payload.data.category)
      } catch {
        // Recovery is opportunistic.
      } finally {
        if (!cancelled) setBatchRecoveryComplete(true)
      }
    }

    void recover()
    return () => {
      cancelled = true
    }
  }, [batch, isRetrying, isSubmitting])

  useEffect(() => {
    if (!faceAnalysisTaskId) {
      setSourcePhotoStatus('idle')
      return
    }
    if (!batchRecoveryComplete) {
      setSourcePhotoStatus('waiting')
      return
    }
    if (batch) {
      setSourcePhotoStatus((current) => (
        current === 'waiting' || current === 'loading' ? 'idle' : current
      ))
      return
    }
    if (sourcePhotoAttemptRef.current === faceAnalysisTaskId) return

    sourcePhotoAttemptRef.current = faceAnalysisTaskId
    const controller = new AbortController()
    let cancelled = false

    const restoreFaceAnalysisPhoto = async () => {
      setSourcePhotoStatus('loading')
      setError(null)

      try {
        const response = await fetch(
          `/api/face-analysis/${encodeURIComponent(faceAnalysisTaskId)}/photo`,
          { signal: controller.signal },
        )
        if (!response.ok) throw new Error('Face Analysis photo is unavailable')

        const blob = await response.blob()
        if (!blob.type.startsWith('image/') || blob.size === 0) {
          throw new Error('Face Analysis photo is invalid')
        }

        const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
        const file = new File([blob], `face-analysis-${faceAnalysisTaskId}.${extension}`, { type: blob.type })
        const preview = URL.createObjectURL(blob)

        if (cancelled) {
          URL.revokeObjectURL(preview)
          return
        }

        releaseSourcePreview()
        sourcePreviewUrlRef.current = preview
        setUserImage({ file, preview, source: 'face-analysis' })
        setSourcePhotoStatus('restored')
        analytics.trackCustomEvent('style_explorer_source_photo_restored', {
          source: 'face-analysis',
          task_id: faceAnalysisTaskId,
        })
      } catch (reason) {
        if (cancelled || (reason instanceof DOMException && reason.name === 'AbortError')) return
        setSourcePhotoStatus('error')
        analytics.trackCustomEvent('style_explorer_source_photo_restore_failed', {
          source: 'face-analysis',
          task_id: faceAnalysisTaskId,
        })
      }
    }

    void restoreFaceAnalysisPhoto()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [batch, batchRecoveryComplete, faceAnalysisTaskId, releaseSourcePreview])

  const dispatchFrames = async (
    batchId: string,
    presets: Array<FramePreset & { batchIndex?: number; lookKey?: string }>,
    batchSize: number,
  ) => {
    if (!userImage?.file) return

    for (let index = 0; index < presets.length; index += 1) {
      if (index > 0) await sleep(FRAME_DISPATCH_STAGGER_MS)
      const preset = presets[index]
      const batchIndex = typeof preset.batchIndex === 'number' ? preset.batchIndex : index
      try {
        const formData = new FormData()
        formData.append('userImage', userImage.file)
        formData.append('framePresetId', preset.id)
        formData.append('batchId', batchId)
        formData.append('batchSize', String(batchSize))
        formData.append('batchIndex', String(batchIndex))
        formData.append('styleIntent', styleIntent)
        formData.append('occasion', occasion)
        formData.append('category', category)
        formData.append('lookKey', preset.lookKey ?? `${styleIntent}-${preset.id}`)

        const response = await fetch('/api/try-on/glasses/style-explorer/frame', { method: 'POST', body: formData })
        const payload = await response.json()
        if (!response.ok || !payload.success) throw new Error(payload.error || `Failed to submit ${preset.name}`)
        const task = { ...payload.data.task, status: normalizeTryOnStatus(payload.data.task.status) } as BatchTask<FramePreset>
        setBatch((current) => current ? ({
          ...current,
          tasks: current.tasks.map((item) => item.preset.id === preset.id ? task : item),
        }) : current)
      } catch (reason) {
        const failed = {
          ...createQueuedTask(batchId, preset, batchIndex),
          status: 'failed' as const,
          errorMessage: reason instanceof Error ? reason.message : `Failed to submit ${preset.name}`,
        }
        setBatch((current) => current ? ({
          ...current,
          tasks: current.tasks.map((item) => item.preset.id === preset.id ? failed : item),
        }) : current)
      }
    }
  }

  const handleGenerate = async () => {
    if (isLocked || batch || !userImage?.file || recommendationIds.length !== 4) return
    if (remainingCredits < 4) {
      setError('Style Explorer needs 4 credits to create four distinct looks.')
      return
    }
    setIsSubmitting(true)
    setError(null)

    try {
      const response = await fetch('/api/try-on/glasses/style-explorer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ styleIntent, occasion, category, presetIds: recommendationIds }),
      })
      const payload = await response.json()
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Style Explorer failed to start')
      const nextBatch = {
        ...payload.data,
        tasks: payload.data.presets.map((preset: FramePreset, index: number) =>
          createQueuedTask(payload.data.batchId, preset, index)),
      } as BatchResult<FramePreset>
      setBatch(nextBatch)
      analytics.trackStyleExplorerGenerationStarted({
        batchId: payload.data.batchId,
        presetIds: recommendationIds,
        styleIntent,
        occasion,
        category,
      })
      await dispatchFrames(payload.data.batchId, payload.data.presets, 4)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Style Explorer failed to start')
    } finally {
      setIsSubmitting(false)
    }
  }

  const retryFailed = async () => {
    if (!userImage?.file || !batch || !failedTasks.length) {
      setError('Upload your photo again to retry failed looks.')
      return
    }
    if (remainingCredits < failedTasks.length) {
      setError(`You need ${failedTasks.length} credits to retry failed looks.`)
      return
    }
    setIsRetrying(true)
    setError(null)
    const retryPresets = failedTasks.map((task, index) => ({ ...task.preset, batchIndex: index }))
    setBatch((current) => current ? ({
      ...current,
      tasks: current.tasks.map((task) => {
        const retry = retryPresets.find((preset) => preset.id === task.preset.id)
        return retry ? createQueuedTask(current.batchId, retry, retry.batchIndex) : task
      }),
    }) : current)
    await dispatchFrames(batch.batchId, retryPresets, batch.tasks.length)
    setIsRetrying(false)
  }

  const download = async (task: BatchTask<FramePreset>) => {
    if (!task.resultImageUrl) return
    analytics.trackCustomEvent('style_explorer_download_clicked', { task_id: task.taskId })
    try {
      await downloadImage(task.resultImageUrl, generateResultFilename('visutry-style', task.taskId))
    } catch {
      setError('Download failed. Please try again.')
    }
  }

  const share = async (task: BatchTask<FramePreset>) => {
    const shareUrl = `${window.location.origin}/${locale}/share/${task.taskId}`
    analytics.trackCustomEvent('style_explorer_share_clicked', { task_id: task.taskId })
    const result = await shareOrCopy(shareUrl, { title: 'VisuTry Style', text: 'Check out my virtual try-on look!' })
    if (result === 'failed') {
      setError('Could not share this look.')
      return
    }
    setShareNotice(result === 'shared' ? 'Shared' : 'Link copied')
    analytics.trackStyleExplorerShareCompleted(task.taskId)
    window.setTimeout(() => setShareNotice(null), 2000)
  }

  const reset = () => {
    if (batch) dismissedBatch.current = batch.batchId
    setBatch(null)
    setError(null)
    setDetailTask(null)
    analytics.trackStyleExplorerExploreAgain()
  }

  const replacementOptions = STYLE_EXPLORER_GLASSES_PRESETS.filter((preset) => (
    (category === 'all' || preset.category === category) && !recommendationIds.includes(preset.id)
  ))

  return (
    <main data-preview-active={isStudio && Boolean(batch || isLocked) || undefined} className={isStudio ? studio.workspace : "mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8"}>
      {isStudio ? (
        <>
          <StudioBar resultId={batch?.batchId} back="/en/try-on/glasses" help="Choose a portrait, then set your style and occasion. Tap a suggested frame to swap it, or refresh the group. Generating four looks requires four credits." />
          <div className={studio.inner}>
            <div className={styles.intro}>
              <p className={studio.kicker}>Style Explorer</p>
              <h1 className={studio.title}>{batch ? <>Your four <em>looks.</em></> : <>Find a <em>different mood.</em></>}</h1>
            </div>
          </div>
        </>
      ) : (
      <div className="mb-6 flex flex-col gap-4 border-b border-gray-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-gray-950">Style Explorer</h1>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">NEW</span>
          </div>
          <p className="mt-1 text-sm text-gray-600">Discover how different eyewear styles can change your look.</p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm">
          <span className="font-semibold text-gray-700">Credits</span>
          <span className="font-bold text-gray-950">{remainingCredits}</span>
        </div>
      </div>

      )}
      <div className={isStudio ? studio.inner : undefined}>
      <div className={isStudio ? styles.layout : "grid gap-5 lg:grid-cols-[390px_minmax(0,1fr)]"}>
        <aside className={isStudio ? 'space-y-8' : 'space-y-4'}>
          <section className={isStudio ? undefined : "rounded-lg border border-gray-200 bg-white p-4 shadow-sm"}>
            {!isStudio && <StepHeading number="1" title="Your Photo" />}
            <ImageUpload compact={isStudio} className={isStudio ? styles.input : undefined}
              selectedFile={userImage?.file} onPreparing={setPreparingPhoto}
              currentImage={userImage?.preview}
              loading={isLocked || isSourcePhotoLoading}
              loadingText={isSourcePhotoLoading ? 'Loading your Face Analysis photo…' : undefined}
              onImageSelect={(file, preview) => {
                releaseSourcePreview()
                setUserImage({ file, preview, source: 'upload' })
                setBatch(null)
                setSourcePhotoStatus('overridden')
                setError(null)
                analytics.trackCustomEvent('style_explorer_photo_uploaded', { file_type: file.type })
              }}
              onImageRemove={() => {
                releaseSourcePreview()
                setUserImage(null)
                setBatch(null)
                setSourcePhotoStatus('dismissed')
                setError(null)
              }}
              label="Your photo"
              description={isStudio ? 'Click or drag to upload' : 'Clear front-facing photo'}
              height="h-[210px]"
              iconType="user"
            />
            {sourcePhotoStatus === 'restored' && (
              <div
                className="mt-2 flex items-start gap-2 rounded-md bg-blue-50 px-2.5 py-2 text-xs font-medium text-blue-700"
                role="status"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Loaded from your Face Analysis. Click the photo to replace it.</span>
              </div>
            )}
            {sourcePhotoStatus === 'error' && (
              <p className="mt-2 text-xs font-medium text-amber-700" role="alert">
                We couldn&apos;t restore your Face Analysis photo. Please upload it again.
              </p>
            )}
          </section>

          <section className={isStudio ? undefined : "rounded-lg border border-gray-200 bg-white p-4 shadow-sm"}>
            {!isStudio && <StepHeading number="2" title="Define Your Style" />}
            <ControlGroup studio={isStudio} label="Style Intent">
              <div className="grid grid-cols-3 gap-2">
                {STYLE_OPTIONS.map((option) => (
                  <ChoiceButton
                    key={option.value}
                    active={styleIntent === option.value}
                    disabled={isLocked}
                    onClick={() => {
                      setStyleIntent(option.value)
                      setBatch(null)
                      recommend(option.value, category, occasion)
                      analytics.trackCustomEvent('style_explorer_style_selected', { style_intent: option.value })
                    }}
                  >
                    {option.label}
                  </ChoiceButton>
                ))}
              </div>
            </ControlGroup>
            <ControlGroup studio={isStudio} label="Frame Category">
              <div className="grid grid-cols-3 gap-2">
                {CATEGORY_OPTIONS.map((option) => (
                  <ChoiceButton
                    key={option.value}
                    active={category === option.value}
                    disabled={isLocked}
                    onClick={() => {
                      setCategory(option.value)
                      setBatch(null)
                      recommend(styleIntent, option.value, occasion)
                      analytics.trackCustomEvent('style_explorer_category_selected', { category: option.value })
                    }}
                  >
                    {option.label}
                  </ChoiceButton>
                ))}
              </div>
            </ControlGroup>
            <ControlGroup studio={isStudio} label="Occasion (Optional)">
              <div className="grid grid-cols-4 gap-2">
                {OCCASION_OPTIONS.map((option) => (
                  <ChoiceButton
                    key={option.value}
                    active={occasion === option.value}
                    disabled={isLocked}
                    onClick={() => {
                      setOccasion(option.value)
                      setBatch(null)
                      recommend(styleIntent, category, option.value)
                      analytics.trackCustomEvent('style_explorer_occasion_selected', { occasion: option.value })
                    }}
                  >
                    {option.label}
                  </ChoiceButton>
                ))}
              </div>
            </ControlGroup>

            <div className={isStudio ? styles.heading : "mt-4 flex items-center justify-between"}>
              <h3 className="text-xs font-bold uppercase tracking-wide text-gray-600">Recommended Frames</h3>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  recommend(styleIntent, category, occasion, recommendationIds)
                  analytics.trackCustomEvent('style_explorer_frames_refreshed')
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 disabled:text-gray-400"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
            <div className={isStudio ? styles.frames : "mt-2 grid grid-cols-4 gap-2"}>
              {recommendedPresets.map((preset, index) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setReplaceIndex(index)}
                  className={isStudio ? 'disabled:cursor-not-allowed' : "rounded-md border border-gray-200 p-1.5 text-center hover:border-blue-400 disabled:cursor-not-allowed"}
                  title={`Replace ${preset.name}`}
                >
                  {isStudio ? (
                    <>
                      <span className={styles.cover}>
                        <OptimizedImage src={`/${preset.assetPath}`} alt="" width={420} height={254} className="object-contain" />
                      </span>
                      {preset.name}
                      <small>Tap to replace</small>
                    </>
                  ) : (
                  <>
                  <OptimizedImage
                    src={`/${preset.assetPath}`}
                    alt={preset.name}
                    width={400}
                    height={400}
                    className="aspect-square w-full object-contain"
                  />
                  <span className="mt-1 block truncate text-[10px] font-semibold text-gray-700">{preset.name}</span>
                  </>
                  )}
                </button>
              ))}
            </div>

            {remainingCredits < 4 && (
              <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Four looks require 4 credits. You currently have {remainingCredits}.{' '}
                <Link href={`/${locale}/pricing`} className="font-bold underline">Get credits</Link>
              </p>
            )}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!canGenerate}
              className={isStudio ? cn(studio.button, 'w-full') : "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"}
            >
              {isLocked ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isLocked ? 'Exploring Looks...' : 'Explore 4 Looks'}
              {isStudio && <span aria-hidden="true">· 4 credits</span>}
            </button>
            {isStudio ? (
              <p className={cn(studio.note, 'mt-3')}><Info size={16} />
                {remainingCredits} credits available. {userImage?.file ? 'Review your photo before starting.' : 'Choose your photo before starting.'}
              </p>
            ) : <p className="mt-2 text-center text-xs text-gray-500">Uses 4 credits</p>}
          </section>
        </aside>

        <section className={isStudio ? (batch ? styles.results : styles.details) : "min-h-[680px] rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:p-5"}>
          {(!isStudio || batch) && (
          <div className="mb-4 flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <StepHeading number="3" title={batch ? 'Your Looks' : 'Explore Your Looks'} />
            {batch && activeCount === 0 && (
              <div className="flex gap-2">
                <Link
                  href={`/${locale}/dashboard/history`}
                  onClick={() => analytics.trackCustomEvent('style_explorer_dashboard_clicked')}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold text-gray-700 hover:border-blue-300"
                >
                  View in Dashboard
                </Link>
                <button onClick={reset} className="rounded-lg border border-blue-300 px-3 py-2 text-xs font-bold text-blue-700">
                  Explore Again
                </button>
              </div>
            )}
          </div>

          )}
          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <XCircle className="mt-0.5 h-4 w-4" />
              <span>{error}</span>
            </div>
          )}
          {shareNotice && (
            <div className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-gray-950 px-4 py-2 text-sm font-semibold text-white">
              {shareNotice}
            </div>
          )}

          {!batch ? (
            isStudio ? (
              <details className="text-slate-800">
                <summary>{userImage ? 'Why these frames?' : 'About Style Explorer'}</summary>
                {userImage ? <PreviewGrid presets={recommendedPresets} styleIntent={styleIntent} occasion={occasion} /> :
                  <EmptyWorkspace presets={recommendedPresets} />}
              </details>
            ) : userImage ? (
              <PreviewGrid presets={recommendedPresets} styleIntent={styleIntent} occasion={occasion} />
            ) : <EmptyWorkspace presets={recommendedPresets} />
          ) : (
            <>
              {activeCount > 0 && (
                <p className="mb-4 text-sm text-gray-500">
                  Creating your {styleIntent} looks for {occasion}. This may take a few moments. You can leave this page
                  and check completed results in Dashboard History.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {batch.tasks.map((task) => {
                  const preset = getTopPickPresetById(task.preset.id)
                  const look = preset ? getStyleLookCopy(preset, styleIntent, occasion) : null
                  return (
                    <ResultCard
                      key={task.taskId}
                      task={task}
                      look={look}
                      onDetail={() => task.status === 'completed' && setDetailTask(task)}
                      onDownload={() => download(task)}
                      onShare={() => share(task)}
                    />
                  )
                })}
              </div>
              {activeCount === 0 && (
                <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="inline-flex items-center gap-2 text-sm text-green-700">
                    <CheckCircle2 className="h-4 w-4" /> Saved automatically to your Dashboard History.
                  </p>
                  {failedTasks.length > 0 && (
                    <button
                      type="button"
                      onClick={retryFailed}
                      disabled={isRetrying || remainingCredits < failedTasks.length}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:bg-gray-300"
                    >
                      <RotateCcw className="h-4 w-4" /> Retry Failed ({failedTasks.length})
                    </button>
                  )}
                </div>
              )}
              {activeCount === 0 && completedCount > 0 && (
                <ContextualExperienceHandoff locale={locale} placement="style-explorer" />
              )}
            </>
          )}
        </section>
      </div>

      </div>

      {replaceIndex !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/50 p-4" onClick={() => setReplaceIndex(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="replace-frame-title"
            className="max-h-[80vh] w-full max-w-3xl overflow-auto rounded-xl bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 id="replace-frame-title" className="font-bold text-gray-950">Replace this frame</h2>
                <p className="text-sm text-gray-500">The other three recommendations stay unchanged.</p>
              </div>
              <button onClick={() => setReplaceIndex(null)} aria-label="Close replacement selector"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {replacementOptions.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setRecommendationIds((current) => current.map((id, index) => index === replaceIndex ? preset.id : id))
                    setReplaceIndex(null)
                    analytics.trackCustomEvent('style_explorer_frame_replaced', { preset_id: preset.id })
                  }}
                  className="rounded-lg border border-gray-200 p-3 text-left hover:border-blue-400"
                >
                  <OptimizedImage
                    src={`/${preset.assetPath}`}
                    alt={preset.name}
                    width={400}
                    height={400}
                    className="aspect-square w-full object-contain"
                  />
                  <p className="mt-2 text-xs font-bold text-gray-900">{preset.name}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {detailTask && (
        <LookDrawer
          task={detailTask}
          locale={locale}
          styleIntent={styleIntent}
          occasion={occasion}
          onClose={() => setDetailTask(null)}
          onDownload={() => download(detailTask)}
          onShare={() => share(detailTask)}
        />
      )}
    </main>
  )
}

function StepHeading({ number, title }: { number: string; title: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{number}</span>
      <h2 className="text-sm font-bold text-gray-950">{title}</h2>
    </div>
  )
}

function ControlGroup({ label, children, studio }: { label: string; children: React.ReactNode; studio: boolean }) {
  return (
    <div className={studio ? styles.group : "mt-4"}>
      <p className="mb-2 text-xs font-semibold text-gray-600">{label}</p>
      {children}
    </div>
  )
}

function ChoiceButton({ active, disabled, onClick, children }: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'rounded-md border px-2 py-2 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        active ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-blue-300',
      )}
    >
      {children}
    </button>
  )
}

function EmptyWorkspace({ presets }: { presets: GlassesPreset[] }) {
  return (
    <div className="flex min-h-[590px] flex-col items-center justify-center text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-50 text-blue-600">
        <Glasses className="h-10 w-10" />
      </span>
      <h2 className="mt-5 text-xl font-bold text-gray-950">Discover four distinct looks</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-gray-600">
        We&apos;ll select frames that match your style and create four different looks for you.
      </p>
      <div className="mt-8 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        {presets.map((preset, index) => (
          <div key={preset.id} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <OptimizedImage
              src={`/${preset.assetPath}`}
              alt=""
              width={400}
              height={400}
              className="aspect-square w-full object-contain opacity-50"
            />
            <p className="mt-2 text-xs font-semibold text-gray-500">Look {index + 1}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function PreviewGrid({ presets, styleIntent, occasion }: {
  presets: GlassesPreset[]
  styleIntent: StyleIntent
  occasion: StyleOccasion
}) {
  return (
    <div>
      <p className="mb-4 text-sm text-gray-500">Based on {styleIntent} style for {occasion}.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {presets.map((preset, index) => {
          const look = getStyleLookCopy(preset, styleIntent, occasion)
          return (
            <article key={preset.id} className="overflow-hidden rounded-lg border border-gray-200">
              <div className="flex aspect-[2/1] items-center justify-center bg-gray-50 p-5">
                <OptimizedImage
                  src={`/${preset.assetPath}`}
                  alt={preset.name}
                  fill
                  wrapperClassName="relative h-full w-full"
                  className="object-contain"
                />
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-gray-950">{index + 1}. {look.name}</h3>
                <TagList tags={look.tags} />
                <p className="mt-3 text-sm leading-5 text-gray-600">{look.summary}</p>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function ResultCard({ task, look, onDetail, onDownload, onShare }: {
  task: BatchTask<FramePreset>
  look: StyleLookCopy | null
  onDetail: () => void
  onDownload: () => void
  onShare: () => void
}) {
  return (
    <article className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <button type="button" onClick={onDetail} disabled={task.status !== 'completed'} className="relative block aspect-[4/3] w-full bg-gray-50 text-left">
        {task.status === 'completed' && task.resultImageUrl ? (
          <OptimizedImage
            src={task.resultImageUrl}
            alt={`${look?.name ?? task.preset.name} result`}
            fill
            wrapperClassName="relative h-full w-full"
            className="object-cover"
          />
        ) : task.status === 'failed' ? (
          <span className="flex h-full flex-col items-center justify-center px-6 text-center text-red-600">
            <XCircle className="mb-3 h-8 w-8" />
            <span className="text-sm font-semibold">{task.errorMessage || 'Generation failed'}</span>
          </span>
        ) : (
          <span className="relative flex h-full flex-col items-center justify-center overflow-hidden">
            <span className="absolute inset-0 bg-gray-100" />
            <Loader2 className={cn('relative mb-3 h-9 w-9 animate-spin', task.status === 'queued' ? 'text-gray-400' : 'text-blue-600')} />
            <span className="relative text-sm font-semibold text-gray-600">
              {task.status === 'queued' ? 'Queued' : 'Generating'} {look?.name ?? task.preset.name}
            </span>
            <span className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-gray-200">
              <span className="block h-full w-1/3 animate-pulse bg-blue-600" />
            </span>
          </span>
        )}
        {task.status === 'completed' && (
          <span className="absolute right-3 top-3 rounded-full bg-white/90 p-1.5 text-gray-600 shadow"><Info className="h-4 w-4" /></span>
        )}
      </button>
      <div className="p-4">
        <h3 className="text-sm font-bold text-gray-950">{look?.name ?? task.preset.name}</h3>
        {look && <TagList tags={look.tags} />}
        {look && <p className="mt-2 text-sm leading-5 text-gray-600">{look.summary}</p>}
        {task.status === 'completed' && (
          <div className="mt-3 flex justify-end gap-2 border-t border-gray-100 pt-3">
            <button onClick={onDownload} aria-label="Download look" className="rounded-md p-2 text-gray-600 hover:bg-gray-100 hover:text-blue-700"><Download className="h-4 w-4" /></button>
            <button onClick={onShare} aria-label="Share look" className="rounded-md p-2 text-gray-600 hover:bg-gray-100 hover:text-blue-700"><Share2 className="h-4 w-4" /></button>
            <button onClick={onDetail} aria-label="View look details" className="rounded-md p-2 text-gray-600 hover:bg-gray-100 hover:text-blue-700"><Info className="h-4 w-4" /></button>
          </div>
        )}
      </div>
    </article>
  )
}

function TagList({ tags }: { tags: string[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span key={tag} className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-blue-700">{tag}</span>
      ))}
    </div>
  )
}

function LookDrawer({ task, locale, styleIntent, occasion, onClose, onDownload, onShare }: {
  task: BatchTask<FramePreset>
  locale: string
  styleIntent: StyleIntent
  occasion: StyleOccasion
  onClose: () => void
  onDownload: () => void
  onShare: () => void
}) {
  const preset = getTopPickPresetById(task.preset.id)
  if (!preset || !task.resultImageUrl) return null
  const look = getStyleLookCopy(preset, styleIntent, occasion)

  return (
    <div className="fixed inset-0 z-[60] bg-gray-950/50" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="look-detail-title"
        className="ml-auto h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <span className="text-sm font-bold text-gray-950">Look Detail</span>
          <button onClick={onClose} aria-label="Close details"><X className="h-5 w-5" /></button>
        </div>
        <OptimizedImage
          src={task.resultImageUrl}
          alt={look.name}
          width={800}
          height={600}
          className="aspect-[4/3] w-full object-cover"
        />
        <div className="space-y-5 p-5">
          <div>
            <h2 id="look-detail-title" className="text-lg font-bold text-gray-950">{look.name}</h2>
            <TagList tags={look.tags} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-950">Why it works</h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">{look.whyItWorks}</p>
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-950">Frame details</h3>
            <dl className="mt-2 grid grid-cols-[100px_1fr] gap-y-2 text-sm">
              <dt className="text-gray-500">Frame type</dt><dd className="capitalize text-gray-800">{preset.shape.replace(/-/g, ' ')}</dd>
              <dt className="text-gray-500">Material</dt><dd className="capitalize text-gray-800">{preset.material}</dd>
              <dt className="text-gray-500">Color</dt><dd className="capitalize text-gray-800">{preset.colorFamily}</dd>
              <dt className="text-gray-500">Best for</dt><dd className="capitalize text-gray-800">{preset.occasionTags.join(', ')}</dd>
              <dt className="text-gray-500">Face shapes</dt><dd className="capitalize text-gray-800">{preset.suitableFaceShapes?.join(', ')}</dd>
            </dl>
          </div>
          <p className="inline-flex items-center gap-2 text-sm text-green-700"><Check className="h-4 w-4" /> Saved automatically to Dashboard History</p>
          <button onClick={onDownload} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700">
            <Download className="h-4 w-4" /> Download Image
          </button>
          <button onClick={onShare} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-300 px-4 py-3 text-sm font-bold text-blue-700">
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? <Share2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Share Look
          </button>
          <Link href={`/${locale}/dashboard/history`} className="block text-center text-sm font-bold text-blue-700 hover:underline">View in Dashboard</Link>
        </div>
      </aside>
    </div>
  )
}
