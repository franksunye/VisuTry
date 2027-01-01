'use client'

import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { reportOffer, type ReportKind } from '@/components/face-analysis/report-offer'
import { Check, Loader2, X } from 'lucide-react'
import { useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { followVerifiedReturn } from '@/lib/checkout-outcome'
import { analytics, getCheckoutAttribution } from '@/lib/analytics'
import { localizedPath } from '@/lib/localized-path'
import { PRICE_CONFIG, QUOTA_CONFIG } from '@/config/pricing'
import { returnCopy as paymentCopy } from './returnCopy'
import { CheckoutFrames, checkoutInputs, type FrameSelection } from './checkout-workspace'
import {
  consumeDraft, delay, draftKey, loadDraft, newAttempt, saveDraft,
  type ReturnFlow, type Upload,
} from './checkout-draft'
import {
  type ConversionPurchaseContext,
  getPaywallCopy,
  getRecoveryNotes,
  getShortfallCopy,
  isRtlLocale,
} from '@/components/payments/conversion-paywall-copy'

export type ConversionPaywallSource = 'try_on' | 'frame_compare' | 'style_explorer' | 'face_analysis'

interface ConversionPaywallBoundaryProps {
  children: ReactNode
  source: ConversionPaywallSource
}

type ReturnState = 'success' | 'cancelled' | 'pending' | 'failed' | null

const CHECKOUT_REQUEST_TIMEOUT_MS = 15_000
const PAYMENT_VERIFY_ATTEMPTS = 24
const PAYMENT_VERIFY_DELAY_MS = 1250
const PAYWALL_HISTORY_KEY = '__visutryConversionPaywall'

function defaultContextForSource(source: ConversionPaywallSource): ConversionPurchaseContext | null {
  if (source === 'face_analysis') return null
  return source
}

function defaultRequiredCredits(context: ConversionPurchaseContext): number | null {
  switch (context) {
    case 'try_on':
      return 1
    case 'frame_compare':
    case 'style_explorer':
    case 'face_analysis_top_picks':
      return 4
    case 'face_analysis_unlock':
      return null
  }
}

function normalizeRequestedContext(value: string | null): ConversionPurchaseContext | null {
  switch (value) {
    case 'face-analysis-top-picks':
    case 'face_analysis_top_picks':
      return 'face_analysis_top_picks'
    case 'face-analysis-unlock':
    case 'face_analysis_unlock':
      return 'face_analysis_unlock'
    case 'style-explorer':
    case 'style_explorer':
      return 'style_explorer'
    case 'frame-compare':
    case 'frame_compare':
      return 'frame_compare'
    case 'try-on':
    case 'try_on':
      return 'try_on'
    default:
      return null
  }
}

function resolveContextForDestination(
  source: ConversionPaywallSource,
  destination: URL,
): ConversionPurchaseContext | null {
  if (source !== 'face_analysis') return defaultContextForSource(source)
  const requested = normalizeRequestedContext(destination.searchParams.get('source'))
  if (requested === 'face_analysis_top_picks' || requested === 'face_analysis_unlock') return requested
  return null
}

function contextAllowedForSource(source: ConversionPaywallSource, context: ReturnFlow) {
  if (source === 'face_analysis') {
    return context === 'face_analysis_start' || context === 'face_analysis_top_picks' || context === 'face_analysis_unlock'
  }
  return source === context
}

function parsePositiveCreditCount(value: string | null | undefined) {
  if (!value) return null
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100) return null
  return parsed
}

function inferRequiredCredits(
  anchor: HTMLAnchorElement,
  destination: URL,
  context: ConversionPurchaseContext,
) {
  const explicit = parsePositiveCreditCount(anchor.dataset.requiredCredits)
    ?? parsePositiveCreditCount(destination.searchParams.get('requiredCredits'))
    ?? parsePositiveCreditCount(destination.searchParams.get('required_credits'))
  if (explicit) return explicit

  const nearbyText = anchor.closest('p,div')?.textContent || ''
  const requirementMatch = nearbyText.match(/(?:require|requires|required|need|needs)\s+(\d+)\s+credits?/i)
    ?? nearbyText.match(/(\d+)\s+credits?\s+(?:to|for)\b/i)
  const inferred = parsePositiveCreditCount(requirementMatch?.[1])
  return inferred ?? defaultRequiredCredits(context)
}

function getCreditsBalance(session: ReturnType<typeof useSession>['data']) {
  if (!session?.user) return 0
  return Math.max(0, (session.user.creditsPurchased || 0) - (session.user.creditsUsed || 0))
}

function getAvailableCredits(session: ReturnType<typeof useSession>['data']) {
  if (!session?.user) return 0
  const remaining = session.user.remainingTrials
  if (typeof remaining === 'number' && Number.isFinite(remaining)) return Math.max(0, remaining)
  return getCreditsBalance(session)
}

function captureUploads(container: HTMLElement | null): Upload[] {
  if (!container) return []

  return Array.from(container.querySelectorAll<HTMLInputElement>('input[type="file"]'))
    .map((input, index) => {
      const file = checkoutInputs.get(input)?.file ?? input.files?.[0]
      return file
        ? { index, ariaLabel: input.getAttribute('aria-label'), file }
        : null
    })
    .filter((upload): upload is Upload => Boolean(upload))
}

async function restoreUploads(container: HTMLElement | null, uploads: Upload[]) {
  if (!container || !uploads.length) return 0

  const inputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="file"]'))
  let restored = 0

  for (const upload of uploads) {
    const input = upload.ariaLabel
      ? inputs.find((candidate) => candidate.getAttribute('aria-label') === upload.ariaLabel) || inputs[upload.index]
      : inputs[upload.index]
    if (!input || input.files?.length) continue

    try {
      const binding = checkoutInputs.get(input)
      if (binding) {
        if (await binding.restore(upload.file)) restored += 1
        continue
      }
      const transfer = new DataTransfer()
      transfer.items.add(upload.file)
      input.files = transfer.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
      restored += 1
      await delay(80)
    } catch {
      // Browser restrictions may prevent FileList restoration. Never treat that
      // as a payment failure and never auto-submit with partial state.
    }
  }

  return restored
}

async function resumeTryOnAction(container: HTMLElement | null, canResume: () => boolean) {
  if (!container) return false

  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!canResume()) return false
    const action = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => !button.disabled && (
        button.dataset.tryOnAction === 'start' || (button.textContent?.trim() || '') === 'Try On'
      ))
    if (action) {
      action.click()
      return true
    }
    await delay(200)
  }

  return false
}

type PaymentVerification = 'completed' | 'failed' | 'pending'

async function verifyPayment(sessionId: string, pricingProduct: string | null): Promise<PaymentVerification> {
  const deadline = Date.now() + 30_000
  for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS && Date.now() < deadline; attempt += 1) {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), Math.min(6500, deadline - Date.now()))
    try {
      const response = await fetch(
        `/api/payment/conversion?session_id=${encodeURIComponent(sessionId)}`,
        { cache: 'no-store', signal: controller.signal },
      )
      const payload = await response.json().catch(() => null)

      if (response.ok && payload?.status === 'completed') {
        const productType = payload.data?.productType
        const verifiedProduct = productType === 'CREDITS_PACK' || productType === 'CREDITS_PACK_PROMO_60'
        const subscription = productType === pricingProduct && /^PREMIUM_(MONTHLY|YEARLY)(_PROMO)?$/.test(productType)
        if (payload.data?.transactionId === sessionId && (verifiedProduct || subscription)) return 'completed'
        return 'failed'
      }

      if ([400, 404].includes(response.status) || (response.ok && ['failed', 'refunded', 'cancelled'].includes(payload?.status))) {
        return 'failed'
      }
    } catch {
      // Network and webhook propagation failures are retried below.
    } finally {
      window.clearTimeout(timeout)
    }

    if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) await delay(PAYMENT_VERIFY_DELAY_MS)
  }

  return 'pending'
}

function buildCheckoutReturnUrl({
  payment,
  context,
  checkoutAttemptId,
  unlockTaskId,
}: {
  payment: 'success' | 'cancelled'
  context: ConversionPurchaseContext
  checkoutAttemptId: string
  unlockTaskId?: string | null
}) {
  const next = new URL(window.location.href)
  next.searchParams.delete('payment')
  next.searchParams.delete('conversion')
  next.searchParams.delete('conversion_attempt')
  next.searchParams.delete('conversion_task_id')
  next.searchParams.delete('session_id')
  next.searchParams.delete('unlock')
  next.searchParams.set('payment', payment)
  next.searchParams.set('conversion', context)
  next.searchParams.set('conversion_attempt', checkoutAttemptId)
  if (unlockTaskId) next.searchParams.set('conversion_task_id', unlockTaskId)

  if (payment === 'success') {
    const separator = next.search ? '&' : '?'
    return `${next.toString()}${separator}session_id={CHECKOUT_SESSION_ID}`
  }
  return next.toString()
}

function historyStateObject() {
  const state = window.history.state
  return state && typeof state === 'object' ? { ...state } : {}
}

export function ConversionPaywallBoundary({ children, source }: ConversionPaywallBoundaryProps) {
  const params = useParams()
  const locale = typeof params.locale === 'string' ? params.locale : 'en'
  const { data: session, update } = useSession()
  const boundaryRef = useRef<HTMLDivElement>(null)
  const frames = useRef<FrameSelection | null>(null)
  const edited = useRef(false)
  const owner = useRef(session?.user?.id)
  useEffect(() => { if (session?.user?.id) owner.current = session.user.id }, [session?.user?.id])
  const dialogRef = useRef<HTMLElement>(null)
  const primaryButtonRef = useRef<HTMLButtonElement>(null)
  const trackedPaywallKeysRef = useRef<Set<string>>(new Set())
  const returnHandledRef = useRef(false)
  const paywallHistoryEntryRef = useRef(false)
  const closeFallbackTimerRef = useRef<number | null>(null)
  const checkoutRequestRef = useRef<{
    controller: AbortController
    reason: 'user' | 'timeout' | null
  } | null>(null)
  const [open, setOpen] = useState(false)
  const [activeContext, setActiveContext] = useState<ConversionPurchaseContext | null>(
    () => defaultContextForSource(source),
  )
  const [activeRequiredCredits, setActiveRequiredCredits] = useState<number | null>(() => {
    const context = defaultContextForSource(source)
    return context ? defaultRequiredCredits(context) : null
  })
  const [activeUnlockTaskId, setActiveUnlockTaskId] = useState<string | null>(null)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [returnState, setReturnState] = useState<ReturnState>(null)
  const [returnMessage, setReturnMessage] = useState<string | null>(null)

  const effectiveContext = activeContext ?? defaultContextForSource(source) ?? 'face_analysis_top_picks'
  const labels = useMemo(() => paymentCopy(locale), [locale])
  const [reportKind, setReportKind] = useState<ReportKind>('standard')
  const reportEntry = useRef<'primary' | 'bottom'>('primary')
  const offer = reportOffer(locale)
  const isReportCheckout = effectiveContext === 'face_analysis_unlock'
  const inlineCheckoutError = isReportCheckout || effectiveContext === 'try_on' || effectiveContext === 'frame_compare'
  useEffect(() => {
    if (inlineCheckoutError && checkoutError && window.innerWidth >= 640) {
      primaryButtonRef.current?.scrollIntoView?.({ block: 'center' })
    }
  }, [checkoutError, inlineCheckoutError])
  const copy = useMemo(() => getPaywallCopy(locale, effectiveContext), [effectiveContext, locale])
  const pricingHref = localizedPath(locale, '/pricing')
  // Preserve the report even for open-in-new-tab. Only a locked report
  // carries an unlock intent. Top Picks just needs a destination.
  const [topPicksTaskId, setTopPicksTaskId] = useState<string | null>(null)
  const plansHref = activeContext === 'face_analysis_unlock' && activeUnlockTaskId
    ? `${pricingHref}?source=face-analysis-unlock&taskId=${encodeURIComponent(activeUnlockTaskId)}`
    : activeContext === 'face_analysis_top_picks' && topPicksTaskId
    ? `${pricingHref}?source=face-analysis-top-picks&taskId=${encodeURIComponent(topPicksTaskId)}`
    : pricingHref
  const creditsCount = QUOTA_CONFIG.CREDITS_PACK
  const creditsPrice = `$${(PRICE_CONFIG.CREDITS_PACK / 100).toFixed(2)}`
  const monthlyPrice = `$${(PRICE_CONFIG.MONTHLY_SUBSCRIPTION / 100).toFixed(2)}`
  const currentCreditsBalance = useMemo(() => getCreditsBalance(session), [session])
  const currentAvailableCredits = useMemo(() => getAvailableCredits(session), [session])
  const creditsNeeded = activeRequiredCredits
    ? Math.max(0, activeRequiredCredits - currentAvailableCredits)
    : null
  const shortfallMessage = activeRequiredCredits && creditsNeeded && creditsNeeded > 0
    ? getShortfallCopy(locale, creditsNeeded, activeRequiredCredits, currentAvailableCredits)
    : null

  const abortPendingCheckout = useCallback(() => {
    if (!checkoutRequestRef.current) return
    checkoutRequestRef.current.reason = 'user'
    checkoutRequestRef.current.controller.abort()
    checkoutRequestRef.current = null
    setCheckoutLoading(false)
  }, [])

  const clearCloseFallback = useCallback(() => {
    if (closeFallbackTimerRef.current === null) return
    window.clearTimeout(closeFallbackTimerRef.current)
    closeFallbackTimerRef.current = null
  }, [])

  const consumePaywallHistoryMarker = useCallback(() => {
    if (typeof window === 'undefined' || !paywallHistoryEntryRef.current) return
    paywallHistoryEntryRef.current = false
    clearCloseFallback()
    try {
      const state = historyStateObject()
      delete state[PAYWALL_HISTORY_KEY]
      window.history.replaceState(state, '', window.location.href)
    } catch {
      // History enhancement must never block navigation or Checkout.
    }
  }, [clearCloseFallback])

  const closePaywallState = useCallback(() => {
    setCheckoutLoading(false)
    setOpen(false)
    if (activeContext === 'face_analysis_unlock') {
      try {
        analytics.trackCustomEvent('face_report_paywall_dismissed', { product_path: 'face_analysis', report_entry: reportEntry.current })
      } catch { /* Optional telemetry. */ }
    }
  }, [activeContext])

  const dismissPaywall = useCallback(() => {
    abortPendingCheckout()
    if (typeof window !== 'undefined' && paywallHistoryEntryRef.current) {
      try {
        window.history.back()
        clearCloseFallback()
        closeFallbackTimerRef.current = window.setTimeout(() => {
          if (!paywallHistoryEntryRef.current) return
          paywallHistoryEntryRef.current = false
          closePaywallState()
        }, 300)
        return
      } catch {
        paywallHistoryEntryRef.current = false
      }
    }
    closePaywallState()
  }, [abortPendingCheckout, clearCloseFallback, closePaywallState])

  useEffect(() => {
    const handlePopState = () => {
      if (!paywallHistoryEntryRef.current) return
      paywallHistoryEntryRef.current = false
      clearCloseFallback()
      abortPendingCheckout()
      closePaywallState()
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      clearCloseFallback()
    }
  }, [abortPendingCheckout, clearCloseFallback, closePaywallState])

  const trackPaywallView = useCallback((
    context: ConversionPurchaseContext,
    requiredCredits: number | null,
  ) => {
    const needed = requiredCredits ? Math.max(0, requiredCredits - currentAvailableCredits) : null
    const placement = context === 'face_analysis_unlock' ? reportEntry.current : undefined
    const trackingKey = `${context}:${requiredCredits ?? 'na'}:${currentAvailableCredits}:${placement ?? ''}`
    if (trackedPaywallKeysRef.current.has(trackingKey)) return
    trackedPaywallKeysRef.current.add(trackingKey)
    analytics.trackPaywallViewed({
      source: context,
      trigger: 'quota_or_credits_cta',
      ...(placement ? { report_entry: placement } : {}),
      remaining_quota: session?.user?.remainingTrials ?? 0,
      credits_balance: currentCreditsBalance,
      available_credits: currentAvailableCredits,
      required_credits: requiredCredits,
      credits_needed: needed,
      product_type: 'CREDITS_PACK',
      credits_count: creditsCount,
      price: PRICE_CONFIG.CREDITS_PACK / 100,
    })
  }, [creditsCount, currentAvailableCredits, currentCreditsBalance, session?.user?.remainingTrials])

  const showPaywall = useCallback((
    context: ConversionPurchaseContext,
    unlockTaskId?: string | null,
    requiredCredits?: number | null,
  ) => {
    const resolvedRequiredCredits = requiredCredits ?? defaultRequiredCredits(context)
    setCheckoutError(null)
    setActiveContext(context)
    setActiveRequiredCredits(resolvedRequiredCredits)
    setActiveUnlockTaskId(unlockTaskId?.trim() || null)

    if (typeof window !== 'undefined' && !paywallHistoryEntryRef.current) {
      try {
        window.history.pushState(
          { ...historyStateObject(), [PAYWALL_HISTORY_KEY]: true },
          '',
          window.location.href,
        )
        paywallHistoryEntryRef.current = true
      } catch {
        // The modal still opens if browser history is unavailable.
      }
    }

    setOpen(true)
    trackPaywallView(context, resolvedRequiredCredits)
  }, [trackPaywallView])

  const persistCurrentContext = useCallback((key: string, context: ReturnFlow) => {
    // A completed preview has no mounted file input. Use the same short-lived,
    // owner-bound draft as the initial comparison, never a photo in the URL.
    const extra = context === 'frame_compare' && frames.current?.firstLook ? frames.current : null
    return saveDraft(key, {
      ...(extra && { firstLook: extra.firstLook }),
      source: context,
      pathname: window.location.pathname,
      owner: owner.current,
      createdAt: Date.now(),
      creditsBalanceBefore: currentCreditsBalance,
      uploads: extra?.original
        ? [{ index: 0, ariaLabel: null, file: extra.original }]
        : captureUploads(boundaryRef.current),
      selectedFrameIds: frames.current?.ids ?? [],
    })
  }, [currentCreditsBalance])

  const continueViaPricing = useCallback(async (flow: ReturnFlow) => {
    const attempt = newAttempt()
    const path = window.location.href
    await Promise.race([persistCurrentContext(draftKey(flow, attempt), flow), delay(1800)])
    if (boundaryRef.current && window.location.href === path) {
      window.location.assign(`${pricingHref}?resume=${flow}&conversion_attempt=${attempt}`)
    }
  }, [persistCurrentContext, pricingHref])

  const handleBoundaryClickCapture = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    if (typeof window === 'undefined') return
    if (event.isTrusted) edited.current = true
    const target = event.target
    if (!(target instanceof Element)) return
    if (source === 'frame_compare' && target.closest('[data-confirm-second]') && returnState !== 'pending') {
      setReturnMessage(null)
    }
    const anchor = target.closest<HTMLAnchorElement>('a[href]')
    if (!anchor) return

    try {
      const destination = new URL(anchor.href, window.location.origin)
      if (destination.origin !== window.location.origin || destination.pathname !== pricingHref) return
      if (returnState === 'pending' || (returnState === 'success' && new URLSearchParams(window.location.search).get('payment') === 'success')) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (source === 'face_analysis' && anchor.hasAttribute('data-analysis-start')) {
        if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          event.preventDefault()
          void continueViaPricing('face_analysis_start')
        }
        return
      }
      const context = resolveContextForDestination(source, destination)
      if (!context) return

      const unlockTaskId = context === 'face_analysis_unlock'
        ? destination.searchParams.get('taskId') || new URL(window.location.href).searchParams.get('taskId')
        : null
      const requiredCredits = inferRequiredCredits(anchor, destination, context)

      event.preventDefault()
      event.stopPropagation()
      setTopPicksTaskId(context === 'face_analysis_top_picks'
        ? new URL(window.location.href).searchParams.get('taskId')?.trim() || null
        : null)
      if (context === 'face_analysis_unlock') {
        reportEntry.current = anchor.dataset.reportEntry === 'bottom' ? 'bottom' : 'primary'
        const kind = anchor.dataset.reportKind
        setReportKind(kind === 'ranked' || kind === 'measured' ? kind : 'standard')
      }
      if (context === 'frame_compare' && frames.current?.firstLook) {
        analytics.trackCustomEvent('compare_second_paywall', { product_path: context })
      }
      showPaywall(context, unlockTaskId, requiredCredits)
      // Capture prevents the report link's own click handler from running.
      if (context === 'face_analysis_unlock' && unlockTaskId) {
        analytics.trackFaceAnalysisUnlockClick(undefined, 'face_analysis', reportEntry.current)
      }
    } catch {
      // Malformed links should fall through to normal browser handling.
    }
  }, [pricingHref, showPaywall, source, continueViaPricing, returnState])

  const handleCheckout = useCallback(async () => {
    if (checkoutLoading || checkoutRequestRef.current || typeof window === 'undefined') return
    const context = activeContext ?? defaultContextForSource(source)
    if (!context) return

    if (context === 'face_analysis_unlock' && !activeUnlockTaskId) {
      setCheckoutError('We could not identify the Face Analysis report to unlock. Close this window and try again from the report.')
      return
    }

    setCheckoutLoading(true)
    setCheckoutError(null)

    const checkoutAttemptId = newAttempt()
    const contextKey = draftKey(context, checkoutAttemptId)
    const controller = new AbortController()
    const checkoutRequest = { controller, reason: null as 'user' | 'timeout' | null }
    checkoutRequestRef.current = checkoutRequest
    const checkoutTimeoutId = window.setTimeout(() => {
      checkoutRequest.reason = 'timeout'
      controller.abort()
    }, CHECKOUT_REQUEST_TIMEOUT_MS)
    const needed = activeRequiredCredits
      ? Math.max(0, activeRequiredCredits - currentAvailableCredits)
      : null

    analytics.trackCreditsPurchaseClick({
      source: context,
      product_type: 'CREDITS_PACK',
      credits_count: creditsCount,
      value: PRICE_CONFIG.CREDITS_PACK / 100,
      remaining_quota: session?.user?.remainingTrials ?? 0,
      credits_balance: currentCreditsBalance,
      available_credits: currentAvailableCredits,
      required_credits: activeRequiredCredits,
      credits_needed: needed,
    })

    const persistencePromise = Promise.resolve()
      .then(() => persistCurrentContext(contextKey, context))
      .catch(() => undefined)

    try {
      const response = await fetch('/api/payment/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          productType: 'CREDITS_PACK',
          successUrl: buildCheckoutReturnUrl({
            payment: 'success',
            context,
            checkoutAttemptId,
            unlockTaskId: activeUnlockTaskId,
          }),
          cancelUrl: buildCheckoutReturnUrl({
            payment: 'cancelled',
            context,
            checkoutAttemptId,
            unlockTaskId: activeUnlockTaskId,
          }),
          ...(context === 'face_analysis_unlock' && activeUnlockTaskId
            ? { unlockTaskId: activeUnlockTaskId }
            : {}),
          attribution: getCheckoutAttribution(locale),
          locale,
        }),
      })
      const payload = await response.json()

      if (!response.ok || !payload.success || !payload.data?.url) {
        throw new Error(payload.error || copy.paymentError)
      }

      if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError')

      if (context === 'frame_compare' && frames.current?.firstLook) {
        analytics.trackCustomEvent('compare_second_checkout', { product_path: 'frame_compare' })
      }
      analytics.trackPaywallCheckoutStarted({
        source: context,
        productType: 'CREDITS_PACK',
        checkoutSessionId: payload.data.sessionId,
        ...(context === 'face_analysis_unlock' && activeUnlockTaskId
          ? { faceAnalysisTaskId: activeUnlockTaskId, reportEntry: reportEntry.current }
          : {}),
        value: PRICE_CONFIG.CREDITS_PACK / 100,
        availableCredits: currentAvailableCredits,
        requiredCredits: activeRequiredCredits,
        creditsNeeded: needed,
      })

      await Promise.race([persistencePromise, delay(1800)])
      if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError')

      // History is a UX enhancement only. Never wait for popstate before entering Stripe.
      consumePaywallHistoryMarker()
      window.location.assign(payload.data.url)
    } catch (error) {
      if (checkoutRequest.reason !== 'user') {
        if (context === 'face_analysis_unlock') {
          try {
            analytics.trackCustomEvent('face_report_checkout_failed', {
              product_path: 'face_analysis', report_entry: reportEntry.current, failure_reason: checkoutRequest.reason === 'timeout' ? 'timeout' : 'checkout_error',
            })
          } catch { /* Keep the original error handling available. */ }
        }
        console.error('Contextual checkout failed:', error)
        setCheckoutError(
          context === 'face_analysis_unlock' || context === 'try_on' || context === 'frame_compare' || checkoutRequest.reason === 'timeout'
            ? copy.paymentError
            : error instanceof Error ? error.message : copy.paymentError,
        )
      }
      setCheckoutLoading(false)
    } finally {
      window.clearTimeout(checkoutTimeoutId)
      if (checkoutRequestRef.current === checkoutRequest) checkoutRequestRef.current = null
    }
  }, [
    activeContext,
    activeRequiredCredits,
    activeUnlockTaskId,
    checkoutLoading,
    consumePaywallHistoryMarker,
    copy.paymentError,
    creditsCount,
    currentAvailableCredits,
    currentCreditsBalance,
    locale,
    persistCurrentContext,
    session?.user?.remainingTrials,
    source,
  ])

  useEffect(() => {
    if (!open) return

    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const boundary = boundaryRef.current as (HTMLDivElement & { inert?: boolean }) | null
    const hadInert = Boolean(boundary?.inert)
    if (boundary) boundary.inert = true

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissPaywall()
      if (event.key !== 'Tab') return
      const items = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')
      if (!items?.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (!dialogRef.current?.contains(document.activeElement)
        || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    const focusTimer = window.setTimeout(() => primaryButtonRef.current?.focus({ preventScroll: true }), 20)

    return () => {
      document.body.style.overflow = previousOverflow
      if (boundary) boundary.inert = hadInert
      window.clearTimeout(focusTimer)
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true })
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [dismissPaywall, open])

  useEffect(() => {
    if (returnHandledRef.current || typeof window === 'undefined') return

    const url = new URL(window.location.href)
    const payment = url.searchParams.get('payment')
    const requested = url.searchParams.get('conversion')
    const conversion = requested === 'face_analysis_start' ? requested : normalizeRequestedContext(requested)
    if ((payment !== 'success' && payment !== 'cancelled') || !conversion) return
    if (!contextAllowedForSource(source, conversion)) return

    returnHandledRef.current = true
    edited.current = false
    const copyContext = conversion === 'face_analysis_start' ? 'try_on' : conversion
    setActiveContext(copyContext)
    setActiveRequiredCredits(defaultRequiredCredits(copyContext))
    const returnCopy = getPaywallCopy(locale, copyContext)
    const notes = getRecoveryNotes(locale)
    const requestedProduct = url.searchParams.get('checkout_product')
    const product = requestedProduct && /^(CREDITS_PACK(_PROMO_60)?|PREMIUM_(MONTHLY|YEARLY)(_PROMO)?)$/.test(requestedProduct)
      ? requestedProduct : null
    const checkoutAttemptId = url.searchParams.get('conversion_attempt')?.trim() || ''
    const contextKey = draftKey(conversion, checkoutAttemptId)
    const returnUnlockTaskId = url.searchParams.get('conversion_task_id')?.trim()
      || url.searchParams.get('taskId')?.trim()
      || ''
    if (conversion === 'face_analysis_unlock' && returnUnlockTaskId) {
      setActiveUnlockTaskId(returnUnlockTaskId)
    }

    const cleanReturnParams = () => {
      url.searchParams.delete('payment')
      url.searchParams.delete('conversion')
      url.searchParams.delete('conversion_attempt')
      url.searchParams.delete('conversion_task_id')
      url.searchParams.delete('session_id')
      url.searchParams.delete('checkout_product')
      url.searchParams.delete('checkout_value')
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }

    const restoreReturnContext = async () => {
      const returnOwner = owner.current
      const active = () => Boolean(boundaryRef.current) && owner.current === returnOwner &&
        window.location.pathname === url.pathname
      const sessionId = url.searchParams.get('session_id') || ''
      const cancelled = payment === 'cancelled'
      const report = conversion === 'face_analysis_unlock'
      const draft = loadDraft(contextKey, conversion, returnOwner)
      if (!cancelled) {
        setReturnState('pending')
        setReturnMessage(labels.checking)
      }
      const verification = cancelled ? 'cancelled' : !sessionId.startsWith('cs_')
        ? 'pending' : await verifyPayment(sessionId, product)
      if (!active()) return

      const paid = verification === 'completed'
      const replay = paid && !followVerifiedReturn(conversion, sessionId, report ? returnUnlockTaskId : undefined)
      if (paid && !replay) {
        analytics.trackPaywallCheckoutReturnVerified({
          source: conversion,
          product_type: product || 'CREDITS_PACK',
          checkout_session_id: sessionId,
        })
      }

      const record = (status: string) => analytics.trackCustomEvent('checkout_context_result', {
        product_path: conversion, journey_type: replay ? 'replay' : verification, completion_status: status,
        success: paid,
      })

      if (paid && report) {
        if (!returnUnlockTaskId) {
          setReturnState('failed')
          setReturnMessage('Payment confirmed. Reopen your latest report from the dashboard.')
          record('missing_task')
          cleanReturnParams()
          void consumeDraft(contextKey)
          return
        }
        record('report_redirect')
        await consumeDraft(contextKey)
        if (!active()) return
        cleanReturnParams()
        const next = new URL(window.location.href)
        next.searchParams.set('taskId', returnUnlockTaskId)
        next.searchParams.set('unlock', 'success')
        window.location.replace(next.toString())
        return
      }

      const context = await draft
      if (!active()) return
      const creditsBefore = context?.creditsBalanceBefore ?? currentCreditsBalance
      let sessionFresh = false
      if (paid) {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            const refreshed = await update()
            if (getCreditsBalance(refreshed) > creditsBefore ||
                (product?.startsWith('PREMIUM_') && refreshed?.user?.isPremiumActive && getAvailableCredits(refreshed) > 0)) {
              sessionFresh = true
              break
            }
          } catch { /* A stale balance must never authorize automatic submission. */ }
          await delay(300)
          if (!active()) return
        }
      }
      if (!active()) return
      const expected = context?.expectedUploads ?? context?.uploads.length
      const restored = edited.current ? 0 : await restoreUploads(boundaryRef.current, context?.uploads ?? [])
      if (!active()) return
      const desired = context?.selectedFrameIds
      const framesOK = conversion !== 'frame_compare' ||
        (!edited.current && !!desired && Boolean(frames.current?.restore(desired, context?.firstLook)))
      const missing = !edited.current && expected !== undefined && expected > restored
      const pending = verification === 'pending'
      const ready = paid && sessionFresh && conversion === 'try_on' && !product &&
        expected === 2 && restored === 2 && context?.uploads.every((u, i) => u.index === i)
      let resumed = false

      // On a delayed balance update keep the attempt so refreshing cannot lose
      // the recovered photos. Verification must run again before any auto-start.
      if (!pending && !(paid && !sessionFresh && context)) {
        // Consume once before a billable action. Old unkeyed returns predate the
        // claim protocol. Keep them compatible with the existing checkout.
        const claimed = await consumeDraft(contextKey, !!ready)
        if (!active()) return
        cleanReturnParams()
        if (ready && (claimed || !checkoutAttemptId)) {
          resumed = await resumeTryOnAction(boundaryRef.current, () => active() && !edited.current)
        }
      }

      const status = !context ? 'unavailable' : edited.current ? 'edited' : missing ? 'missing_uploads' : !framesOK ? 'frames_changed'
        : paid && !sessionFresh ? 'balance_pending'
        : !expected ? 'no_uploads' : 'restored'
      record(status)
      if (conversion === 'frame_compare' && context?.firstLook) {
        analytics.trackCustomEvent('compare_second_return', {
          product_path: conversion, journey_type: replay ? 'replay' : verification, completion_status: status,
        })
      }
      const details = {
        source: conversion, product_type: product || 'CREDITS_PACK',
        payment_verified: paid, session_fresh: sessionFresh,
        restored_uploads: restored, expected_uploads: expected ?? -1,
        restored_frames_exactly: framesOK, original_action_resumed: resumed,
        requires_confirmation: !resumed, completion_status: status,
      }
      if (cancelled && !product) {
        analytics.trackCustomEvent('checkout_cancelled', { ...details, value: PRICE_CONFIG.CREDITS_PACK / 100 })
      } else {
        analytics.trackCustomEvent(paid && !replay ? 'conversion_context_restored' : 'checkout_context_checked', details)
      }
      if (resumed) {
        analytics.trackCustomEvent('original_action_resumed', { source: conversion, product_type: 'CREDITS_PACK' })
      }
      if (pending) {
        setReturnMessage(labels.pending + ' ' + labels.caution)
        return
      }
      if (cancelled) {
        setReturnState('cancelled')
        setReturnMessage(missing ? notes.missing : !context || !framesOK ? returnCopy.cancelledTitle : returnCopy.cancelledBody)
      } else if (!paid) {
        setReturnState('failed')
        setReturnMessage(labels.caution + (missing ? ' ' + notes.missing : ''))
      } else {
        setReturnState('success')
        setReturnMessage(!sessionFresh ? notes.refreshing : missing ? notes.missing :
          !context || edited.current || !framesOK || !expected || conversion === 'face_analysis_start' ? notes.confirmed : returnCopy.successBody)
      }
    }

    void restoreReturnContext()
  }, [currentCreditsBalance, labels, locale, source, update])

  const returnTitle = returnState === 'success'
    ? returnMessage === getRecoveryNotes(locale).refreshing ? labels.payment : copy.successTitle
    : returnState === 'cancelled'
      ? copy.cancelledTitle
      : returnState === 'failed'
        ? locale === 'en' ? 'Payment not verified' : labels.error
        : locale === 'en' ? 'Confirming payment' : labels.payment

  const returnTone = returnState === 'success'
    ? 'border-green-200 bg-green-50 text-green-900'
    : returnState === 'cancelled'
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : returnState === 'failed'
        ? 'border-red-200 bg-red-50 text-red-900'
        : 'border-blue-200 bg-blue-50 text-blue-900'

  const handleViewPlans = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    consumePaywallHistoryMarker()
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (source === 'frame_compare' || (source === 'try_on' && window.location.pathname === localizedPath(locale, '/try-on/glasses'))) {
      event.preventDefault()
      void continueViaPricing(source)
    }
  }

  return (
    <>
      <div ref={boundaryRef} onClickCapture={handleBoundaryClickCapture}
        onChangeCapture={event => { if (event.isTrusted) edited.current = true }}
        onDropCapture={() => { edited.current = true }}>
        <CheckoutFrames.Provider value={frames}>{children}</CheckoutFrames.Provider>
      </div>

      {returnState && returnMessage && (
        <div
          className={`fixed left-4 right-4 z-[90] mx-auto max-w-xl rounded-xl border px-4 py-3 shadow-lg ${returnTone}`}
          style={{ top: 'max(16px, calc(env(safe-area-inset-top) + 8px))' }}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold">{returnTitle}</p>
              <p className="mt-1 text-sm leading-5 opacity-90">{returnMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReturnState(null)
                setReturnMessage(null)
              }}
              className="rounded-md p-1 opacity-70 transition hover:bg-white/70 hover:opacity-100"
              aria-label={copy.close}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {open && (
        <div
          data-testid="conversion-paywall-overlay"
          className="fixed inset-0 z-[80] h-[100dvh] min-h-[100dvh] bg-slate-950/45 backdrop-blur-[1px] sm:flex sm:items-center sm:justify-center sm:p-6"
        >
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            data-checkout-error={(inlineCheckoutError && !!checkoutError) || undefined}
            aria-labelledby={`conversion-paywall-${effectiveContext}`}
            dir={isRtlLocale(locale) ? 'rtl' : 'ltr'}
            className="flex h-[100dvh] min-h-[100dvh] max-h-[100dvh] w-full flex-col overflow-y-auto bg-slate-50 sm:h-auto sm:min-h-0 sm:max-h-[92vh] sm:max-w-[500px] sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl"
          >
            <div
              className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-5 pb-4 sm:rounded-t-2xl sm:pt-4"
              style={{ paddingTop: 'max(16px, calc(env(safe-area-inset-top) + 8px))' }}
            >
              <span className="text-sm font-bold tracking-tight text-slate-950">VisuTry</span>
              <button
                type="button"
                onClick={dismissPaywall}
                className="flex h-11 w-11 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
                aria-label={copy.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className={`mx-auto flex w-full max-w-md flex-1 flex-col px-5 ${inlineCheckoutError && checkoutError ? 'pb-56' : 'pb-32'} pt-6 sm:px-7 sm:pb-8 sm:pt-8`}>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">{copy.eyebrow}</p>
              <h2 id={`conversion-paywall-${effectiveContext}`} className="mt-2 text-[28px] font-bold leading-[1.12] tracking-tight text-slate-950 sm:text-3xl">
                {copy.title}
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {isReportCheckout ? offer[reportKind] : copy.description}
              </p>

              {shortfallMessage && (
                <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm leading-5 text-blue-950" data-testid="conversion-credit-shortfall">
                  <span className="font-bold">{shortfallMessage}</span>
                </div>
              )}

              <div className="vt-order mt-5 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-950">{copy.packTitle(creditsCount)}</h3>
                    <p className="mt-1 text-xs font-medium text-slate-500">{copy.oneTime}</p>
                  </div>
                  <div className="text-end">
                    <div className="text-3xl font-bold tracking-tight text-slate-950">{creditsPrice}</div>
                    {locale === 'en' && <span className="text-xs font-semibold text-slate-600">USD today</span>}
                  </div>
                </div>

                <ul className="mt-5 space-y-3">
                  {(isReportCheckout ? [offer.access, offer.cost] : copy.benefits).map((benefit) => (
                    <li key={benefit} className="flex items-start gap-3 text-sm text-slate-700">
                      <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-green-50 text-green-600">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>

                {isReportCheckout ? (
                  <p className="vt-terms">{copy.benefits[3]}</p>
                ) : locale === 'en' && (
                  <p className="vt-terms">Credits only. To unlock a report, start from its preview.</p>
                )}

                {!inlineCheckoutError && checkoutError && (
                  <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                    {checkoutError}
                  </div>
                )}

                <div
                  className="fixed inset-x-0 bottom-0 z-[95] border-t border-slate-200 bg-white/95 px-5 pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-0"
                  style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
                  data-testid="conversion-paywall-action-bar"
                  data-checkout-actions=""
                  data-report-entry={isReportCheckout ? reportEntry.current : undefined}
                >
                  {inlineCheckoutError && checkoutError && (
                    <div role="alert" className="mx-auto mb-2 max-w-md rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                      {checkoutError}
                    </div>
                  )}
                  <div className="mx-auto flex max-w-md items-center gap-3 sm:block">
                    <div className="min-w-0 flex-1 sm:hidden">
                      <p className="text-xs font-semibold leading-4 text-slate-500">
                        {!isReportCheckout && `${copy.packTitle(creditsCount)} · `}{copy.oneTime}
                      </p>
                      <p className="mt-0.5 text-lg font-bold text-slate-950">{creditsPrice}</p>
                    </div>
                    <button
                      ref={primaryButtonRef}
                      type="button"
                      onClick={handleCheckout}
                      disabled={checkoutLoading}
                      className="inline-flex min-h-12 flex-[1.35] items-center justify-center rounded-xl bg-blue-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-blue-400 sm:w-full"
                    >
                      {checkoutLoading ? (
                        <>
                          <Loader2 className="me-2 h-4 w-4 animate-spin" />
                          {copy.processing}
                        </>
                      ) : (
                        copy.continueLabel(creditsPrice)
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                <p className="text-sm font-semibold text-slate-800">{copy.regularUse}</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-slate-500">{copy.standardFrom(monthlyPrice)}</span>
                  <a
                    href={plansHref}
                    onClick={handleViewPlans}
                    className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    {copy.viewPlans} →
                  </a>
                </div>
              </div>

              <p className="mt-auto pt-6 text-center text-xs text-slate-600">{copy.secureCheckout}</p>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
