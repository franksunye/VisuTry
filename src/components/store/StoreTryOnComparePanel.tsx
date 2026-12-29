'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { stylistVerdict } from '@/modules/store/domain/stylist-guidance'
import { Heart, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { FRAME_DISPATCH_STAGGER_MS, sleep } from '@/lib/try-on/batch-types'
import { isUnknownPollFailure, type StoreTryOnPollFailReason } from '@/lib/store-tryon-poll-policy'
import { startStoreTryOnPollLoop } from '@/lib/store-tryon-poll-loop'
import type { MerchantRuntimeTryOnTaskRef } from '@/lib/commerce-handoff/merchant-runtime-state'
import { buildStoreOutboundUrl } from '@/lib/store-outbound-links'
import {
  appendMerchantContinuation,
  createMerchantContinuation,
  merchantPricingPath,
  type MerchantContinuationContext,
} from '@/lib/commerce-handoff/merchant-continuation'
import type { StoreExperiencePolicy } from '@/modules/store/domain/experience-policy'
import { DEFAULT_DECISION_JOURNEY_POLICY, type DecisionJourneyStage } from '@/modules/store/domain/decision-journey'
import { formatPublicStorePrice } from '@/modules/store/domain/format-public-store-price'

type FrameMeta = {
  id: string
  name: string
  imageUrl: string | null
  productUrl: string | null
  price: number | null
  currency: string | null
  shape: string
  productBrand: string | null
}

type TryOnRetryAction = 'resume' | 'resubmit' | 'none'

type TryOnTile = {
  merchantFrameId: string
  taskId: string | null
  source: 'LIVE_TRYON' | 'PREPARED_DEMO' | null
  sourceRef: { assetKey: string; provenanceId: string; manifestVersion: string; shopperProfileId: string; shopperProfileVersion: string } | null
  disclosure: 'PREPARED_DEMO' | 'LOCAL_QA_FIXTURE' | null
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'timed_out' | 'status_unknown'
  resultImageUrl: string | null
  errorMessage: string | null
  retryAction: TryOnRetryAction
  frame: FrameMeta
}

type StoreTryOnComparePanelProps = {
  merchantSlug: string
  experienceType: 'STORE' | 'CAMPAIGN'
  experienceSlug?: string
  locale: string
  merchantSessionId: string
  decisionResultToken?: string | null
  selectedFrames: FrameMeta[]
  photoPreview?: string
  accent: string
  onError: (message: string) => void
  experiencePolicy: StoreExperiencePolicy
  decisionJourneyStages?: DecisionJourneyStage[]
  initialBatchId?: string | null
  initialTasks?: MerchantRuntimeTryOnTaskRef[] | null
  onContinuationBatchId?: (batchId: string) => void
  onTryOnTasksChange?: (tasks: MerchantRuntimeTryOnTaskRef[]) => void
  onCompareStarted?: (started: boolean) => void
  stylist?: boolean
  stylistVisible?: boolean
  stylistIntent?: Parameters<typeof stylistVerdict>[1]
  onStylistBusy?: (busy: boolean) => void
  decisionResultHref?: string | null
}

function restoreTilesFromTasks(
  selectedFrames: FrameMeta[],
  initialTasks?: MerchantRuntimeTryOnTaskRef[] | null,
): TryOnTile[] {
  if (!initialTasks?.length) return []
  return initialTasks.flatMap((task) => {
    const frame = selectedFrames.find((item) => item.id === task.merchantFrameId)
    if (!frame || !task.taskId) return []
    return [{
      merchantFrameId: task.merchantFrameId,
      taskId: task.taskId,
      source: 'LIVE_TRYON' as const,
      sourceRef: null,
      disclosure: null,
      status: 'processing' as const,
      resultImageUrl: null,
      errorMessage: null,
      retryAction: 'none' as const,
      frame,
    }]
  })
}

function retryActionForPollFailure(reason: StoreTryOnPollFailReason): TryOnRetryAction {
  if (isUnknownPollFailure(reason)) return 'resume'
  if (reason === 'session_restart' || reason === 'unavailable' || reason === 'forbidden') return 'none'
  return 'resubmit'
}

function deviceTypeLabel(): string {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'desktop'
  return window.matchMedia('(max-width: 768px)').matches ? 'mobile' : 'desktop'
}

function formatPrice(price: number | null, currency: string | null): string | null {
  return formatPublicStorePrice(price, currency)
}

// Keep the original image elements mounted while switching views. A failed
// asset is retried independently of the already accepted try-on request.
function PreparedPortrait({ tile, onReady }: { tile: TryOnTile; onReady: () => void }) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const src = tile.resultImageUrl
  useEffect(() => {
    if (!src || state !== 'loading') return
    const timer = setTimeout(() => setState('error'), 15000)
    return () => clearTimeout(timer)
  }, [attempt, src, state])

  const label = tile.disclosure === 'LOCAL_QA_FIXTURE' ? 'QA fixture' : 'prepared demo result'
  return (
    <figure className="relative h-full overflow-hidden rounded-2xl bg-[#ebeae5]">
      {src && state !== 'error' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={attempt} src={src} alt={`${tile.frame.name} — ${label}`}
          data-testid={`store-tryon-result-${tile.merchantFrameId}`}
          className={`h-full w-full object-cover object-[50%_35%] ${state === 'ready' ? '' : 'opacity-0'}`}
          onLoad={() => { setState('ready'); onReady() }}
          onError={() => setState('error')} />
      )}
      {state !== 'ready' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center text-sm" role="status">
          {state === 'error' ? (
            <>
              <span>Image unavailable.</span>
              <button type="button" aria-label={`Reload ${tile.frame.name}`}
                className="min-h-11 font-semibold underline underline-offset-4"
                onClick={() => { setAttempt(n => n + 1); setState('loading') }}>Reload</button>
            </>
          ) : tile.status === 'failed' ? 'Preview unavailable.' : (
            <><Loader2 className="mb-2 h-5 w-5 motion-safe:animate-spin" />Loading…</>
          )}
        </div>
      )}
      <figcaption className="absolute bottom-2 left-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#162e2b] sm:bottom-3 sm:left-3">
        {tile.frame.name}
      </figcaption>
    </figure>
  )
}

function StylistMirror({
  tiles, selectedFrames, stylistIntent, decisionResultHref, dispatching, compareEnabled,
  compareStarted, unavailable, retryPreviews, compare, stylistVisible,
}: Pick<StoreTryOnComparePanelProps, 'selectedFrames' | 'stylistIntent' | 'decisionResultHref'> & {
  tiles: TryOnTile[]
  dispatching: boolean
  compareEnabled: boolean
  compareStarted: boolean
  stylistVisible: boolean
  unavailable: boolean
  retryPreviews: () => void
  compare: () => Promise<boolean>
}) {
  const [loaded, setLoaded] = useState<Record<string, string>>({})
  const [focus, setFocus] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const attempted = useRef(false)
  const pair = selectedFrames.length > 1
  const ready = !dispatching && !unavailable && selectedFrames.length > 0 && selectedFrames.every(frame =>
    tiles.some(tile => tile.merchantFrameId === frame.id && tile.status === 'completed'
      && tile.source === 'PREPARED_DEMO' && tile.resultImageUrl && loaded[frame.id] === tile.resultImageUrl),
  )
  const needsCompare = pair && compareEnabled && !compareStarted
  const failed = tiles.some(tile => tile.status === 'failed' || (tile.status === 'completed' && !tile.resultImageUrl))
  // The shopper already chose to try both frames. Record the impression once,
  // only after both portraits are visible. A failed save needs explicit retry.
  useEffect(() => {
    if (!stylistVisible || !ready || !needsCompare || attempted.current) return
    attempted.current = true
    void compare().then(ok => setSaveFailed(!ok))
  }, [ready, needsCompare, compare, stylistVisible])

  return (
    <section aria-label="Prepared previews"
      className="grid items-center gap-5 text-[#162e2b] md:grid-cols-[1.55fr_1fr] md:gap-8">
      <div className="min-w-0">
        <div className={`mx-auto grid gap-2 sm:gap-3 ${pair && !focus ? 'grid-cols-2' : 'max-w-[320px]'}`}>
          {tiles.map(tile => (
            <div key={tile.merchantFrameId} hidden={Boolean(focus && focus !== tile.merchantFrameId)}
              className={`aspect-[4/5] min-h-40 w-full min-w-0 ${focus ? 'max-h-[54svh]' : 'max-h-[46svh]'}`}>
              <PreparedPortrait key={tile.resultImageUrl} tile={tile} onReady={() => {
                if (tile.resultImageUrl) setLoaded(previous => ({ ...previous, [tile.merchantFrameId]: tile.resultImageUrl! }))
              }} />
            </div>
          ))}
        </div>
        {pair && ready && (
          <div role="group" aria-label="Preview size" className="mx-auto mt-3 flex w-fit max-w-full rounded-full bg-[#eceee9] p-1">
            {[null, ...selectedFrames].map(frame => {
              const id = frame?.id ?? null
              return (
                <button key={id ?? 'pair'} type="button" aria-pressed={focus === id}
                  aria-label={frame ? `Enlarge ${frame.name}` : 'Side by side'}
                  onClick={() => setFocus(id)}
                  className="min-h-11 rounded-full px-3 text-xs font-semibold aria-pressed:bg-white aria-pressed:shadow-sm sm:px-5 sm:text-sm">
                  {frame?.name ?? 'Both'}
                </button>
              )
            })}
          </div>
        )}
      </div>
      <div className="space-y-4">
        {unavailable ? <p role="alert">Previews are unavailable for this session. Edit your preferences to review your options.</p>
          : failed && !dispatching ? (
            <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={retryPreviews}>Retry missing previews</button>
          ) : ready ? (
            <div role="status">
              <h3 className="mb-2 font-serif text-2xl font-normal italic">My recommendation</h3>
              <p className="text-[15px] leading-6 sm:text-base">{stylistVerdict(selectedFrames, stylistIntent)}</p>
            </div>
          ) : null}
        <p className="text-xs leading-5 text-[#526660]">
          {tiles.some(tile => tile.disclosure === 'LOCAL_QA_FIXTURE') ? 'QA fixture · not a Try-On image' : 'Prepared demo portrait. Preview style only, not physical fit.'}
        </p>
        {ready && needsCompare && (saveFailed ? (
          <button type="button" className="min-h-11 font-semibold underline" onClick={() => {
            setSaveFailed(false)
            void compare().then(ok => setSaveFailed(!ok))
          }}>Retry saving comparison</button>
        ) : <p role="status" className="text-sm">Saving comparison…</p>)}
        {ready && !needsCompare && decisionResultHref && (
          <Link data-testid="store-decision-result-continuation" href={decisionResultHref}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#153f38] px-5 py-3 text-sm font-semibold text-white hover:bg-[#162e2b]">
            View your result
          </Link>
        )}
      </div>
    </section>
  )
}

export function StoreTryOnComparePanel({
  merchantSlug,
  experienceType,
  experienceSlug,
  locale,
  merchantSessionId,
  decisionResultToken,
  selectedFrames,
  photoPreview,
  accent,
  onError,
  experiencePolicy,
  decisionJourneyStages = DEFAULT_DECISION_JOURNEY_POLICY.enabledStages,
  initialBatchId,
  initialTasks,
  onContinuationBatchId,
  onTryOnTasksChange,
  onCompareStarted,
  stylist = false,
  stylistVisible = true,
  stylistIntent,
  onStylistBusy,
  decisionResultHref,
}: StoreTryOnComparePanelProps) {
  const t = useTranslations('storeShopper')
  const [tiles, setTiles] = useState<TryOnTile[]>(() => restoreTilesFromTasks(selectedFrames, initialTasks))
  const [batchId, setBatchId] = useState<string | null>(initialBatchId ?? null)
  const [dispatching, setDispatching] = useState(false)
  const [compareStarted, setCompareStarted] = useState(false)
  const [favoritedIds, setFavoritedIds] = useState<string[]>([])
  const [inquiryFrameId, setInquiryFrameId] = useState<string | null>(null)
  const [inquiryEmail, setInquiryEmail] = useState('')
  const [inquiryName, setInquiryName] = useState('')
  const [inquiryNote, setInquiryNote] = useState('')
  const [inquirySending, setInquirySending] = useState(false)
  const [inquirySent, setInquirySent] = useState(false)
  const [continuationState, setContinuationState] = useState<'AUTH_REQUIRED' | 'CONSUMER_CREDITS_REQUIRED' | null>(null)
  const [sessionLimitReached, setSessionLimitReached] = useState(false)
  const [sessionNotice, setSessionNotice] = useState<'session_restart' | 'unavailable' | null>(null)
  const pollControllersRef = useRef(new Map<string, () => void>())
  const inFlightSubmitRef = useRef(new Set<string>())

  useEffect(() => {
    if (initialBatchId && !batchId) setBatchId(initialBatchId)
  }, [batchId, initialBatchId])

  // A new shopper Session starts a new, independent interaction allowance.
  useEffect(() => { setSessionLimitReached(false) }, [merchantSessionId])

  const merchantContinuation: MerchantContinuationContext | null = createMerchantContinuation({
    locale,
    merchantSlug,
    experienceType,
    experienceSlug,
  })

  const signInHref = merchantContinuation
    ? `/${locale}/auth/signin?callbackUrl=${encodeURIComponent(appendMerchantContinuation(merchantContinuation.canonicalReturnPath, merchantContinuation))}`
    : `/${locale}/auth/signin`
  const pricingHref = merchantContinuation ? merchantPricingPath(merchantContinuation) : `/${locale}/pricing`

  const postIntent = useCallback(
    async (input: {
      type: 'FAVORITE' | 'PRODUCT_CLICK' | 'INQUIRY'
      merchantFrameId: string
      productUrl?: string | null
      email?: string
      name?: string
      note?: string
    }) => {
      const res = await fetch('/api/store/sessions/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug,
          merchantSessionId,
          type: input.type,
          merchantFrameId: input.merchantFrameId,
          clientActionId: `${input.type.toLowerCase()}:${merchantSessionId}:${input.merchantFrameId}:${Date.now()}`,
          productUrl: input.productUrl ?? undefined,
          email: input.email,
          name: input.name,
          note: input.note,
          locale,
          deviceType: deviceTypeLabel(),
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || t('errors.intent'))
      }
      return json.data
    },
    [merchantSlug, merchantSessionId, locale, t],
  )

  const startTryOn = useCallback(async () => {
    if (!experiencePolicy.tryOnEnabled || selectedFrames.length === 0 || dispatching || sessionLimitReached) return
    const framesToSubmit = selectedFrames.filter(
      (frame) => !tiles.some((tile) => tile.merchantFrameId === frame.id && (Boolean(tile.taskId) || Boolean(tile.sourceRef))),
    )
    if (framesToSubmit.length === 0) return
    setDispatching(true)
    onError('')
    setContinuationState(null)
    setSessionNotice(null)
    const nextBatchId = batchId || (
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `batch-${Date.now()}`
    )
    setBatchId(nextBatchId)
    setCompareStarted(false)
    onCompareStarted?.(false)

    setTiles((current) => {
      const byFrame = new Map(current.map((tile) => [tile.merchantFrameId, tile]))
      const next = selectedFrames.map((frame) => {
        const existing = byFrame.get(frame.id)
        if (existing?.taskId || existing?.sourceRef) return existing
        return {
          merchantFrameId: frame.id,
          taskId: null,
          source: null,
          sourceRef: null,
          disclosure: null,
          status: 'queued' as const,
          resultImageUrl: null,
          errorMessage: null,
          retryAction: 'none' as const,
          frame,
        }
      })
      const extras = current.filter(
        (tile) => (tile.taskId || tile.sourceRef) && !selectedFrames.some((item) => item.id === tile.merchantFrameId),
      )
      return [...next, ...extras]
    })

    for (let i = 0; i < framesToSubmit.length; i++) {
      const frame = framesToSubmit[i]
      try {
        const res = await fetch('/api/store/sessions/try-on', {
          ...(stylist && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? { signal: AbortSignal.timeout(20000) } : {}),
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            merchantSlug,
            merchantSessionId,
            merchantFrameId: frame.id,
            batchId: nextBatchId,
            clientSubmissionId: `${nextBatchId}:${frame.id}`,
            decisionResultToken: decisionResultToken ?? undefined,
            locale,
            deviceType: deviceTypeLabel(),
          }),
        })
        const json = await res.json()
        if (stylist && res.ok && json.success && (json.data.source !== 'PREPARED_DEMO' || !json.data.imageUrl || !json.data.sourceRef)) {
          throw new Error('Prepared preview unavailable')
        }
        if (!res.ok || !json.success) {
          if (json.code === 'AI_SESSION_LIMIT_REACHED') {
            setSessionLimitReached(true)
            // Keep only delivered / task-backed tiles. The remainder were
            // never accepted by the server and must not offer "Try again".
            setTiles((current) => current.filter((tile) => tile.taskId || tile.sourceRef))
            break
          }
          if (json.code === 'AUTH_REQUIRED' || json.code === 'CONSUMER_CREDITS_REQUIRED') {
            setContinuationState(json.code)
            onContinuationBatchId?.(nextBatchId)
            // The server rejected this submission before creating a task. Remove
            // this frame and every later placeholder that was never submitted;
            // only task-backed tiles may remain visible or enter polling.
            setTiles((current) =>
              current.filter((tile) => tile.taskId || tile.status !== 'queued'),
            )
            break
          }
          setTiles((current) =>
            current.map((tile) =>
              tile.merchantFrameId === frame.id
                ? {
                    ...tile,
                    status: 'failed',
                    errorMessage: json.error || t('errors.tryOn'),
                    retryAction: 'resubmit',
                  }
                : tile,
            ),
          )
        } else if (json.data.source === 'PREPARED_DEMO') {
          setTiles((current) => current.map((tile) => tile.merchantFrameId === frame.id
            ? {
                ...tile,
                taskId: null,
                source: 'PREPARED_DEMO',
                sourceRef: json.data.sourceRef,
                disclosure: json.data.disclosure,
                status: 'completed',
                resultImageUrl: json.data.imageUrl,
                errorMessage: null,
                retryAction: 'none',
                frame: { ...tile.frame, ...json.data.frame },
              }
            : tile))
        } else {
          setTiles((current) =>
            current.map((tile) =>
              tile.merchantFrameId === frame.id
                ? {
                    ...tile,
                    source: 'LIVE_TRYON',
                    taskId: json.data.taskId,
                    // The submit response confirms task creation but does not
                    // include the capability-protected Result asset URL. Even
                    // an immediately completed task must pass through poll so
                    // the UI receives that canonical delivery URL.
                    status: json.data.status === 'failed' ? 'failed' : 'processing',
                    retryAction: json.data.status === 'failed' ? 'resubmit' : 'none',
                    frame: { ...tile.frame, ...json.data.frame },
                  }
                : tile,
            ),
          )
        }
      } catch {
        setTiles((current) =>
          current.map((tile) =>
            tile.merchantFrameId === frame.id
              ? { ...tile, status: 'failed', errorMessage: t('errors.tryOn'), retryAction: 'resubmit' }
              : tile,
          ),
        )
      }

      if (i < framesToSubmit.length - 1) {
        await sleep(FRAME_DISPATCH_STAGGER_MS)
      }
    }

    setDispatching(false)
  }, [
    selectedFrames,
    tiles,
    dispatching,
    merchantSlug,
    merchantSessionId,
    decisionResultToken,
    locale,
    onError,
    batchId,
    onContinuationBatchId,
    onCompareStarted,
    experiencePolicy.tryOnEnabled,
    sessionLimitReached,
    t,
  ])

  const activeTaskKey = tiles
    .filter((tile) => tile.taskId && (tile.status === 'processing' || tile.status === 'queued'))
    .map((tile) => tile.taskId)
    .sort()
    .join(',')

  useEffect(() => {
    const pollControllers = pollControllersRef.current
    const taskIds = activeTaskKey ? activeTaskKey.split(',').filter(Boolean) : []
    const active = new Set(taskIds)

    for (const [taskId, stop] of [...pollControllers.entries()]) {
      if (!active.has(taskId)) {
        stop()
        pollControllers.delete(taskId)
      }
    }

    const applyTile = (taskId: string, patch: Partial<TryOnTile>) => {
      setTiles((current) =>
        current.map((item) => {
          if (item.taskId !== taskId) return item
          if (item.status === 'completed' && patch.status && patch.status !== 'completed') {
            return item
          }
          return { ...item, ...patch }
        }),
      )
    }

    const failMessage = (reason: StoreTryOnPollFailReason) => {
      if (reason === 'timed_out') return t('tryOn.timedOut')
      if (reason === 'session_restart') return t('errors.sessionRestart')
      if (reason === 'unavailable') return t('errors.capabilityUnavailable')
      if (reason === 'not_found') return t('tryOn.failed')
      return t('errors.tryOn')
    }

    for (const taskId of taskIds) {
      if (pollControllers.has(taskId)) continue

      const handle = startStoreTryOnPollLoop({
        poll: async (signal) => {
          const res = await fetch('/api/store/sessions/try-on/poll', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              merchantSlug,
              merchantSessionId,
              taskId,
              locale,
              deviceType: deviceTypeLabel(),
            }),
            signal,
          })
          let body: unknown = null
          try {
            body = await res.json()
          } catch {
            body = null
          }
          return {
            httpStatus: res.status,
            retryAfterHeader: res.headers.get('retry-after'),
            body,
          }
        },
        onTerminal: (result) => {
          pollControllers.delete(taskId)
          if (result.kind === 'completed') {
            applyTile(taskId, {
              status: 'completed',
              resultImageUrl: result.data.resultImageUrl ?? null,
              errorMessage: null,
              retryAction: 'none',
            })
            if (result.data.frame) {
              setTiles((current) =>
                current.map((item) =>
                  item.taskId === taskId
                    ? { ...item, frame: { ...item.frame, ...(result.data.frame as Partial<FrameMeta>) } }
                    : item,
                ),
              )
            }
            return
          }
          if (result.kind === 'confirmed_failed') {
            applyTile(taskId, {
              status: 'failed',
              errorMessage: result.data.errorMessage || t('tryOn.failed'),
              retryAction: 'resubmit',
            })
            return
          }
          if (result.kind === 'timed_out') {
            applyTile(taskId, {
              status: 'timed_out',
              errorMessage: t('tryOn.timedOut'),
              retryAction: 'resume',
            })
            return
          }
          if (result.kind === 'entitlement') {
            setContinuationState(result.code)
            applyTile(taskId, {
              status: 'failed',
              errorMessage: t('errors.tryOn'),
              retryAction: 'none',
            })
            return
          }
          if (result.reason === 'session_restart') {
            setSessionNotice('session_restart')
            applyTile(taskId, {
              status: 'failed',
              errorMessage: failMessage(result.reason),
              retryAction: 'none',
            })
            return
          }
          if (result.reason === 'unavailable' || result.reason === 'forbidden') {
            setSessionNotice('unavailable')
            applyTile(taskId, {
              status: 'failed',
              errorMessage: failMessage(result.reason),
              retryAction: 'none',
            })
            return
          }
          applyTile(taskId, {
            status: isUnknownPollFailure(result.reason) ? 'status_unknown' : 'failed',
            errorMessage: failMessage(result.reason),
            retryAction: retryActionForPollFailure(result.reason),
          })
        },
      })
      pollControllers.set(taskId, handle.stop)
    }

    return () => {
      for (const taskId of taskIds) {
        const stop = pollControllers.get(taskId)
        if (stop) {
          stop()
          pollControllers.delete(taskId)
        }
      }
    }
  }, [activeTaskKey, merchantSlug, merchantSessionId, locale, t])

  useEffect(() => {
    const controllers = pollControllersRef.current
    return () => {
      for (const stop of controllers.values()) stop()
      controllers.clear()
    }
  }, [])

  useEffect(() => {
    const tasks = tiles
      .filter((tile): tile is TryOnTile & { taskId: string } => Boolean(tile.taskId))
      .map((tile) => ({ merchantFrameId: tile.merchantFrameId, taskId: tile.taskId }))
    onTryOnTasksChange?.(tasks)
  }, [tiles, onTryOnTasksChange])

  const completed = tiles.filter((tile) => tile.status === 'completed' && tile.resultImageUrl)
  const showCompare = experiencePolicy.compareEnabled && compareStarted && completed.length >= 2

  const resumeUnknownStatus = (tile: TryOnTile) => {
    if (!tile.taskId) return
    setSessionNotice(null)
    setTiles((current) =>
      current.map((item) =>
        item.merchantFrameId === tile.merchantFrameId
          ? { ...item, status: 'processing', errorMessage: null, retryAction: 'none' }
          : item,
      ),
    )
  }

  const resubmitFailed = async (tile: TryOnTile) => {
    if (!batchId || tile.retryAction !== 'resubmit') return
    if (inFlightSubmitRef.current.has(tile.merchantFrameId)) return
    inFlightSubmitRef.current.add(tile.merchantFrameId)
    setTiles((current) =>
      current.map((item) =>
        item.merchantFrameId === tile.merchantFrameId
          ? { ...item, status: 'queued', errorMessage: null, taskId: null, source: null, sourceRef: null, disclosure: null, retryAction: 'none' }
          : item,
      ),
    )
    try {
      const res = await fetch('/api/store/sessions/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug,
          merchantSessionId,
          merchantFrameId: tile.merchantFrameId,
          batchId,
          clientSubmissionId: `${batchId}:${tile.merchantFrameId}:retry:${Date.now()}`,
          decisionResultToken: decisionResultToken ?? undefined,
          locale,
          deviceType: deviceTypeLabel(),
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        if (json.code === 'AI_SESSION_LIMIT_REACHED') {
          setSessionLimitReached(true)
          setTiles((current) => current.map((item) =>
            item.merchantFrameId === tile.merchantFrameId
              ? { ...item, status: 'failed', errorMessage: 'This shopping session has reached its Try-On limit.', retryAction: 'none' }
              : item,
          ))
          return
        }
        if (json.code === 'AUTH_REQUIRED' || json.code === 'CONSUMER_CREDITS_REQUIRED') {
          setContinuationState(json.code)
          onContinuationBatchId?.(batchId)
          setTiles((current) =>
            current.filter((item) => item.taskId || item.status !== 'queued'),
          )
          return
        }
        setTiles((current) =>
          current.map((item) =>
            item.merchantFrameId === tile.merchantFrameId
              ? {
                  ...item,
                  status: 'failed',
                  errorMessage: json.error || t('errors.tryOn'),
                  retryAction: 'resubmit',
                }
              : item,
          ),
        )
        return
      }
      setTiles((current) =>
        current.map((item) =>
          item.merchantFrameId === tile.merchantFrameId
            ? json.data.source === 'PREPARED_DEMO' ? {
                ...item,
                source: 'PREPARED_DEMO',
                sourceRef: json.data.sourceRef,
                disclosure: json.data.disclosure,
                taskId: null,
                status: 'completed',
                resultImageUrl: json.data.imageUrl,
                errorMessage: null,
                retryAction: 'none',
              } : {
                ...item,
                source: 'LIVE_TRYON',
                taskId: json.data.taskId,
                status: 'processing',
                retryAction: 'none',
              }
            : item,
        ),
      )
    } catch {
      setTiles((current) =>
        current.map((item) =>
          item.merchantFrameId === tile.merchantFrameId
            ? { ...item, status: 'failed', errorMessage: t('errors.tryOn'), retryAction: 'resubmit' }
            : item,
        ),
      )
    } finally {
      inFlightSubmitRef.current.delete(tile.merchantFrameId)
    }
  }

  const framesNeedingSubmit = selectedFrames.filter(
    (frame) => !tiles.some((tile) => tile.merchantFrameId === frame.id && (Boolean(tile.taskId) || Boolean(tile.sourceRef))),
  )
  // A Stylist selection is already an explicit request for prepared previews.
  // Keep the normal Store start button unchanged and guard effect replays.
  const startedFromSelection = useRef(false)
  const [openingCompare, setOpeningCompare] = useState(false)
  useEffect(() => {
    if (!stylist || startedFromSelection.current) return
    startedFromSelection.current = true
    void startTryOn()
  }, [stylist, startTryOn])
  useEffect(() => {
    onStylistBusy?.(dispatching || openingCompare)
  }, [dispatching, openingCompare, onStylistBusy])

  const openCompare = async () => {
    if (openingCompare) return false
    setOpeningCompare(true)
    onError('')
    try {
      const res = await fetch('/api/store/sessions/compare', {
        ...(stylist && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? { signal: AbortSignal.timeout(20000) } : {}),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug,
          merchantSessionId,
          clientActionId: `compare:${merchantSessionId}:${stylist && batchId ? batchId : Date.now()}`,
          frameIds: completed.map((tile) => tile.merchantFrameId),
          locale,
          deviceType: deviceTypeLabel(),
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || t('errors.intent'))
      }
      setCompareStarted(true)
      onCompareStarted?.(true)
      return true
    } catch (error) {
      if (!stylist) onError(error instanceof Error ? error.message : t('errors.intent'))
      return false
    } finally {
      setOpeningCompare(false)
    }
  }

  if (stylist) {
    return (
      <StylistMirror stylistVisible={stylistVisible} selectedFrames={selectedFrames} tiles={tiles} stylistIntent={stylistIntent}
        decisionResultHref={decisionResultHref} dispatching={dispatching} compareEnabled={experiencePolicy.compareEnabled}
        compareStarted={compareStarted} unavailable={Boolean(sessionLimitReached || continuationState || sessionNotice)}
        retryPreviews={() => void startTryOn()} compare={openCompare} />
    )
  }
  const tryOnStepNumber = decisionJourneyStages.indexOf('TRY_ON') + 1

  return (
    <section className="rounded-[2rem] border border-slate-200/80 bg-white p-5 shadow-[0_22px_70px_rgba(15,23,42,0.07)] sm:p-7">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Step {tryOnStepNumber} · {t('tryOn.editLabel')}</p>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-slate-950 sm:text-3xl">{t('tryOn.title')}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{t('tryOn.subtitle')}</p>
        </div>
        {framesNeedingSubmit.length > 0 && !sessionLimitReached ? (
          <button
            type="button"
            onClick={() => void startTryOn()}
            disabled={dispatching}
            data-testid="store-tryon-start"
            className="inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-60"
            style={{ backgroundColor: accent }}
          >
            {dispatching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('tryOn.starting')}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {framesNeedingSubmit.length === 1
                  ? (t.has('tryOn.startOne') ? t('tryOn.startOne') : 'Try On This Frame')
                  : t('tryOn.start', { count: framesNeedingSubmit.length })}
              </>
            )}
          </button>
        ) : null}
      </div>

      {sessionLimitReached ? (
        <div role="status" data-testid="store-tryon-session-limit" className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
          <p className="font-semibold">You have used the Try-Ons included in this shopping session.</p>
          <p className="mt-1">You can still view your results, compare completed looks and visit products.</p>
        </div>
      ) : null}

      {sessionNotice ? (
        <div
          className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800"
          role="alert"
          data-testid={sessionNotice === 'session_restart' ? 'store-tryon-session-restart' : 'store-tryon-unavailable'}
        >
          <p className="font-semibold">
            {sessionNotice === 'session_restart'
              ? t('errors.sessionRestart')
              : t('errors.capabilityUnavailable')}
          </p>
        </div>
      ) : null}

      {continuationState ? (
        <div
          className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
          data-testid="merchant-entitlement-continuation"
        >
          <p className="font-semibold">
            {continuationState === 'AUTH_REQUIRED'
              ? 'Your sponsored Try-On is used. Sign in to continue with Consumer credits.'
              : 'Your Consumer credits are unavailable. Buy credits to continue this experience.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {continuationState === 'AUTH_REQUIRED' ? (
              <Link
                href={signInHref}
                className="inline-flex items-center rounded-xl bg-slate-950 px-3 py-2 font-semibold text-white hover:bg-slate-800"
                data-testid="merchant-sign-in-continuation"
              >
                Sign in to continue
              </Link>
            ) : null}
            <Link
              href={pricingHref}
              className="inline-flex items-center rounded-xl border border-amber-300 bg-white px-3 py-2 font-semibold text-amber-950 hover:bg-amber-100"
              data-testid="merchant-credits-continuation"
            >
              Get Consumer credits
            </Link>
          </div>
        </div>
      ) : null}

      {tiles.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {tiles.map((tile) => {
              const priceLabel = formatPrice(tile.frame.price, tile.frame.currency)
              return (
                <div
                  key={tile.merchantFrameId}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="relative aspect-[4/5] bg-gradient-to-b from-slate-50 to-slate-100">
                    {tile.status === 'completed' && tile.resultImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={tile.resultImageUrl}
                        alt={tile.disclosure === 'LOCAL_QA_FIXTURE'
                          ? `${tile.frame.name} — QA fixture, not a Try-On image`
                          : tile.source === 'PREPARED_DEMO'
                            ? `${tile.frame.name} — prepared demo result`
                            : tile.frame.name}
                        data-testid={`store-tryon-result-${tile.taskId || tile.merchantFrameId}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center text-sm text-slate-500" role="status" aria-live="polite">
                        {(tile.status === 'queued' || tile.status === 'processing') && (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            <span>
                              {tile.status === 'queued'
                                ? t('tryOn.queued')
                                : t('tryOn.processing')}
                            </span>
                          </>
                        )}
                        {tile.status === 'failed' || tile.status === 'timed_out' || tile.status === 'status_unknown' ? (
                          <>
                            <p className={tile.status === 'failed' ? 'text-red-600' : 'text-amber-800'}>
                              {tile.errorMessage || (tile.status === 'timed_out'
                                ? t('tryOn.timedOut')
                                : t('tryOn.failed'))}
                            </p>
                            {tile.retryAction === 'resume' ? (
                              <button
                                type="button"
                                data-testid="store-tryon-check-again"
                                onClick={() => resumeUnknownStatus(tile)}
                                className="inline-flex items-center gap-1 text-sm font-medium text-gray-800 underline"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                {t('tryOn.checkAgain')}
                              </button>
                            ) : null}
                            {tile.retryAction === 'resubmit' ? (
                              <button
                                type="button"
                                data-testid="store-tryon-try-again"
                                onClick={() => void resubmitFailed(tile)}
                                className="inline-flex items-center gap-1 text-sm font-medium text-gray-800 underline"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                {t('tryOn.tryAgain')}
                              </button>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1 p-4">
                    <p className="font-semibold text-slate-900">{tile.frame.name}</p>
                    {tile.disclosure ? (
                      <p className="text-xs font-medium text-slate-600" data-testid={`store-result-source-${tile.merchantFrameId}`}>
                        {tile.disclosure === 'LOCAL_QA_FIXTURE' ? 'QA fixture · not a Try-On image' : 'Prepared demo result'}
                      </p>
                    ) : null}
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-400">{tile.frame.productBrand || t('tryOn.storeBrand')}</p>
                    <p className="text-xs capitalize text-slate-400">{tile.frame.shape}</p>
                    {priceLabel && (
                      <p className="text-sm font-medium text-gray-800">{priceLabel}</p>
                    )}
                    {tile.frame.productUrl && (
                      <button
                        type="button"
                        className="text-sm font-medium underline"
                        style={{ color: accent }}
                        onClick={async () => {
                          try {
                            await postIntent({
                              type: 'PRODUCT_CLICK',
                              merchantFrameId: tile.merchantFrameId,
                              productUrl: tile.frame.productUrl,
                            })
                            window.open(
                              buildStoreOutboundUrl(tile.frame.productUrl!, { experienceType, experienceSlug, linkType: 'product' }),
                              '_blank',
                              'noopener,noreferrer',
                            )
                          } catch (error) {
                            onError(error instanceof Error ? error.message : t('errors.intent'))
                          }
                        }}
                      >
                        {t('tryOn.viewProduct')}
                      </button>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={favoritedIds.includes(tile.merchantFrameId)}
                        onClick={async () => {
                          try {
                            await postIntent({
                              type: 'FAVORITE',
                              merchantFrameId: tile.merchantFrameId,
                            })
                            setFavoritedIds((ids) =>
                              ids.includes(tile.merchantFrameId)
                                ? ids
                                : [...ids, tile.merchantFrameId],
                            )
                          } catch (error) {
                            onError(error instanceof Error ? error.message : t('errors.intent'))
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                      >
                        <Heart
                          className="h-3.5 w-3.5"
                          fill={favoritedIds.includes(tile.merchantFrameId) ? accent : 'none'}
                          style={{ color: accent }}
                        />
                        {favoritedIds.includes(tile.merchantFrameId)
                          ? t('intent.favorited')
                          : t('intent.favorite')}
                      </button>
                      {experiencePolicy.inquiryEnabled ? (
                        <button
                          type="button"
                          onClick={() => {
                            setInquiryFrameId(tile.merchantFrameId)
                            setInquirySent(false)
                          }}
                          className="rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          {t('intent.inquire')}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {experiencePolicy.inquiryEnabled && inquiryFrameId && (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-sm font-semibold text-gray-900">{t('intent.inquiryTitle')}</h3>
              <p className="mt-1 text-xs text-gray-600">{t('intent.inquirySubtitle')}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <input
                  type="email"
                  value={inquiryEmail}
                  onChange={(e) => setInquiryEmail(e.target.value)}
                  placeholder={t('intent.email')}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={inquiryName}
                  onChange={(e) => setInquiryName(e.target.value)}
                  placeholder={t('intent.nameOptional')}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                value={inquiryNote}
                onChange={(e) => setInquiryNote(e.target.value)}
                placeholder={t('intent.noteOptional')}
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                rows={3}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={inquirySending}
                  onClick={async () => {
                    setInquirySending(true)
                    try {
                      await postIntent({
                        type: 'INQUIRY',
                        merchantFrameId: inquiryFrameId,
                        email: inquiryEmail,
                        name: inquiryName || undefined,
                        note: inquiryNote || undefined,
                      })
                      setInquirySent(true)
                      setInquiryFrameId(null)
                      setInquiryEmail('')
                      setInquiryName('')
                      setInquiryNote('')
                    } catch (error) {
                      onError(error instanceof Error ? error.message : t('errors.intent'))
                    } finally {
                      setInquirySending(false)
                    }
                  }}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {inquirySending ? t('intent.sending') : t('intent.send')}
                </button>
                <button
                  type="button"
                  onClick={() => setInquiryFrameId(null)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700"
                >
                  {t('intent.cancel')}
                </button>
              </div>
            </div>
          )}

          {experiencePolicy.inquiryEnabled && inquirySent && (
            <p className="mt-3 text-sm text-emerald-700">{t('intent.sent')}</p>
          )}

          {experiencePolicy.compareEnabled && completed.length >= 2 && !showCompare && (
            <button
              type="button"
              data-testid="store-tryon-open-compare"
              onClick={openCompare}
              disabled={openingCompare}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-semibold text-slate-900 transition hover:border-slate-400 hover:bg-slate-50"
            >
              {t('tryOn.openCompare', { count: completed.length })}
            </button>
          )}

          {showCompare && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="mb-3 font-serif text-xl font-semibold text-slate-900">{t('tryOn.compareTitle')}</h3>
              {photoPreview && (
                <p className="mb-3 text-xs text-gray-500">{t('tryOn.compareHint')}</p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {completed.map((tile) => (
                  <div key={`compare-${tile.merchantFrameId}`} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tile.resultImageUrl!}
                      alt={tile.disclosure === 'LOCAL_QA_FIXTURE'
                        ? `${tile.frame.name} — QA fixture, not a Try-On image`
                        : tile.source === 'PREPARED_DEMO'
                          ? `${tile.frame.name} — prepared demo result`
                          : tile.frame.name}
                      className="aspect-[4/5] w-full object-cover"
                    />
                    <div className="p-3">
                      <p className="text-sm font-semibold text-gray-900">{tile.frame.name}</p>
                      {tile.disclosure ? <p className="mt-1 text-xs font-medium text-slate-600">{tile.disclosure === 'LOCAL_QA_FIXTURE' ? 'QA fixture · not a Try-On image' : 'Prepared demo result'}</p> : null}
                      <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.12em] text-gray-400">{tile.frame.productBrand || t('tryOn.storeBrand')}</p>
                      {tile.frame.productUrl ? (
                        <button
                          type="button"
                          className="mt-2 text-xs font-semibold underline"
                          style={{ color: accent }}
                          onClick={async () => {
                            try {
                              await postIntent({ type: 'PRODUCT_CLICK', merchantFrameId: tile.merchantFrameId, productUrl: tile.frame.productUrl })
                              window.open(
                                buildStoreOutboundUrl(tile.frame.productUrl!, { experienceType, experienceSlug, linkType: 'product' }),
                                '_blank',
                                'noopener,noreferrer',
                              )
                            } catch (error) {
                              onError(error instanceof Error ? error.message : t('errors.intent'))
                            }
                          }}
                        >
                          {t('tryOn.viewProduct')}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
              {decisionResultHref ? (
                <Link
                  href={decisionResultHref}
                  data-testid="store-decision-result-continuation"
                  className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-95"
                  style={{ backgroundColor: accent }}
                >
                  View your result
                </Link>
              ) : null}
            </div>
          )}

          {!showCompare && completed.length > 0 && decisionResultHref ? (
            <Link
              href={decisionResultHref}
              data-testid="store-decision-result-continuation"
              className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-95"
              style={{ backgroundColor: accent }}
            >
              View your result
            </Link>
          ) : null}
        </>
      )}
    </section>
  )
}

