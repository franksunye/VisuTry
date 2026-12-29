'use client'

import { DemoMerchantPreview } from './DemoMerchantPreview'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  ArrowRight,
  CheckCircle2,
  Glasses,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Store,
} from 'lucide-react'
import type { StylistFilters } from '@/modules/store/contracts/requests'
import { DemoStylistBrief } from './DemoStylistBrief'
import { ImageUpload } from '@/components/upload/ImageUpload'
import { StoreTryOnComparePanel } from '@/components/store/StoreTryOnComparePanel'
import { ExperiencePresentationShell, type ExperiencePresentationCopy } from '@/components/store/ExperiencePresentationShell'
import { StoreFitProfile, type StoreFitProfileCopy } from '@/components/store/StoreFitProfile'
import { analyzeFaceLandmarkFile } from '@/lib/face-landmark-client'
import type { FaceLandmarkDetectionResult } from '@/lib/face-landmark-client'
import type { FaceGeometryAnalysis } from '@/types/face-analysis'
import { maxSelectableStoreFrames } from '@/modules/store/domain/experience-policy'
import { DEFAULT_DECISION_JOURNEY_POLICY, type DecisionJourneyStage } from '@/modules/store/domain/decision-journey'
import { resolvePresentationMode } from '@/modules/store/domain/presentation-mode'
import { resolveStoreJourneyProgress, resolveStoreSelectionCtaState } from '@/components/store/store-workspace-ux'
import {
  createMerchantContinuation,
  getMerchantContinuationFromUrl,
  merchantRuntimeContinuationStorageKey,
} from '@/lib/commerce-handoff/merchant-continuation'
import {
  parseMerchantRuntimeContinuationState,
  serializeMerchantRuntimeContinuationState,
  type MerchantRuntimeTryOnTaskRef,
} from '@/lib/commerce-handoff/merchant-runtime-state'
import { isPersistablePreviewUrl } from '@/lib/commerce-handoff/merchant-runtime-preview'
import { formatPublicStorePrice } from '@/modules/store/domain/format-public-store-price'
import { shouldBypassMerchantImageOptimization, publicMerchantImageUrl } from '@/lib/is-loopback-image-url'
import { brandAccentForDisplay } from '@/modules/merchant/domain/merchant-brand-kit'
import type {
  PublicMerchantCatalogFrame,
  PublicMerchantProfile,
} from '@/modules/store/application/get-public-merchant'

type MerchantProfile = PublicMerchantProfile

type SessionState = {
  merchantId: string
  merchantSessionId: string
  expiresAt: string
}

type RecommendedFrame = PublicMerchantCatalogFrame & {
  score: number
  reason: string
}

type StoreCatalogFrame = PublicMerchantCatalogFrame

type RuntimeContinuationState = {
  merchantId: string
  merchantSessionId: string
  expiresAt: string
  photoPreview: string
  recommendations: RecommendedFrame[]
  selectedIds: string[]
  selectionSaved: boolean
  batchId: string | null
  tryOnTasks: MerchantRuntimeTryOnTaskRef[]
}

type StoreShopperExperienceProps = {
  merchantSlug: string
  experienceSlug?: string
  locale: string
  publicPocStorage: boolean
  initialPublicMerchant?: PublicMerchantProfile | null
  kioskMode?: boolean
  stylist?: boolean
}

type LoadState = 'loading' | 'ready' | 'unavailable' | 'error'

function deviceTypeLabel(): string {
  if (typeof window === 'undefined') return 'desktop'
  return window.matchMedia('(max-width: 768px)').matches ? 'mobile' : 'desktop'
}

/** Capture UTM / referrer / AI-agent hints for MerchantSession acquisition. */
function captureStoreAcquisition(): {
  source?: string
  medium?: string
  campaign?: string
  surface?: string
  referrer?: string
  landingUrl?: string
  aiAgentSource?: string
} {
  if (typeof window === 'undefined') return {}
  const params = new URLSearchParams(window.location.search)
  const ua = navigator.userAgent.toLowerCase()
  let aiAgentSource: string | undefined
  if (ua.includes('chatgpt') || ua.includes('gptbot')) aiAgentSource = 'chatgpt'
  else if (ua.includes('claude') || ua.includes('anthropic')) aiAgentSource = 'claude'
  else if (ua.includes('perplexity')) aiAgentSource = 'perplexity'
  else if (ua.includes('gemini') || ua.includes('google-extended')) aiAgentSource = 'gemini'

  const source = params.get('source') || params.get('utm_source') || undefined
  const medium = params.get('medium') || params.get('utm_medium') || undefined
  const campaign = params.get('campaign') || params.get('utm_campaign') || undefined
  const surface = params.get('surface') || undefined
  const referrer = document.referrer || undefined
  const landingUrl = `${window.location.pathname}${window.location.search}` || undefined

  return {
    ...(source ? { source } : {}),
    ...(medium ? { medium } : {}),
    ...(campaign ? { campaign } : {}),
    ...(surface ? { surface } : {}),
    ...(referrer ? { referrer } : {}),
    ...(landingUrl ? { landingUrl } : {}),
    ...(aiAgentSource ? { aiAgentSource } : {}),
  }
}

function MerchantMark({ merchant, accent }: { merchant: MerchantProfile; accent: string }) {
  const logoUrl = publicMerchantImageUrl(merchant.logoUrl)
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {logoUrl ? (
          <Image src={logoUrl} alt="" fill sizes="48px" className="object-contain p-1.5" unoptimized={shouldBypassMerchantImageOptimization(logoUrl)} />
        ) : (
          <Store className="h-6 w-6" style={{ color: accent }} aria-hidden="true" />
        )}
      </div>
      <p className="font-serif text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">{merchant.name}</p>
    </div>
  )
}

function JourneyStep({
  number,
  label,
  active,
  complete,
  accent,
}: {
  number: number
  label: string
  active: boolean
  complete: boolean
  accent: string
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-2 lg:flex-1 lg:rounded-none lg:px-0 lg:py-0">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition"
        style={active || complete ? { backgroundColor: accent, color: 'white' } : { backgroundColor: '#eef1f5', color: '#94a3b8' }}
      >
        {complete ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : number}
      </span>
      <span className={`min-w-0 flex-1 break-words text-xs font-semibold leading-4 sm:text-sm ${active || complete ? 'text-slate-900' : 'text-slate-400'}`}>
        {label}
      </span>
    </div>
  )
}

export function StoreShopperExperience({
  merchantSlug,
  experienceSlug,
  locale,
  publicPocStorage,
  initialPublicMerchant = null,
  kioskMode = false,
  stylist = false,
}: StoreShopperExperienceProps) {
  const t = useTranslations('storeShopper')
  const [loadState, setLoadState] = useState<LoadState>(initialPublicMerchant ? 'ready' : 'loading')
  const [merchant, setMerchant] = useState<MerchantProfile | null>(initialPublicMerchant)
  const showBrief = Boolean(stylist && !kioskMode && !experienceSlug && locale === 'en'
    && merchantSlug === 'visutry-demo-optical' && merchant?.isCanonicalVisuTryDemo)
  const [loadingSample, setLoadingSample] = useState(false)
  const [filters, setFilters] = useState<StylistFilters | null>(null)
  const [privacyAccepted, setPrivacyAccepted] = useState(false)
  const [session, setSession] = useState<SessionState | null>(null)
  const [sessionStarting, setSessionStarting] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<string | undefined>()
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoReady, setPhotoReady] = useState(false)
  const [recommending, setRecommending] = useState(false)
  const [recommendations, setRecommendations] = useState<RecommendedFrame[]>([])
  const [catalogFrames, setCatalogFrames] = useState<StoreCatalogFrame[]>([])
  const [catalogFramesLoaded, setCatalogFramesLoaded] = useState(false)
  const [catalogFramesLoading, setCatalogFramesLoading] = useState(false)
  const [catalogFramesError, setCatalogFramesError] = useState<string | null>(null)
  const [catalogExpanded, setCatalogExpanded] = useState(false)
  const [decisionResultToken, setDecisionResultToken] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectionSaving, setSelectionSaving] = useState(false)
  const [selectionSaved, setSelectionSaved] = useState(false)
  const [compareStarted, setCompareStarted] = useState(false)
  const [faceGeometry, setFaceGeometry] = useState<FaceGeometryAnalysis | null>(null)
  const [faceDetection, setFaceDetection] = useState<FaceLandmarkDetectionResult | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [resumeBatchId, setResumeBatchId] = useState<string | null>(null)
  const [resumeTryOnTasks, setResumeTryOnTasks] = useState<MerchantRuntimeTryOnTaskRef[]>([])
  const [guestCompareUnlocked, setGuestCompareUnlocked] = useState(false)
  const featuredFramesRef = useRef<HTMLElement>(null)
  const tryOnSectionRef = useRef<HTMLDivElement>(null)
  const [storeContinuationQuery, setStoreContinuationQuery] = useState('')
  const [kioskNotice, setKioskNotice] = useState<string | null>(null)
  const [kioskResetting, setKioskResetting] = useState(false)
  const [kioskResetSafetyLatched, setKioskResetSafetyLatched] = useState(false)
  const kioskResetInFlight = useRef(false)
  const kioskResetSafetyLatch = useRef(false)
  const kioskPendingSession = useRef<SessionState | null>(null)
  // A document reload loses the in-memory session ID but not its HttpOnly
  // capability cookie. Confirm server cleanup before this document can create
  // another session and overwrite that capability.
  const kioskOrphanCleanupConfirmed = useRef(false)

  const accent = brandAccentForDisplay(merchant?.accentColor)
  const merchantContinuation = createMerchantContinuation({
    locale,
    merchantSlug,
    experienceType: experienceSlug ? 'CAMPAIGN' : 'STORE',
    experienceSlug,
  })
  const runtimeContinuationKey = merchantContinuation
    ? merchantRuntimeContinuationStorageKey(merchantContinuation)
    : null
  const merchantContinuationPath = merchantContinuation?.canonicalReturnPath
  const kioskIdleTimeoutSeconds = merchant?.experience?.deliveryPolicy?.kioskIdleTimeoutSeconds ?? 120

  const clearRuntimeContinuation = useCallback(() => {
    if (typeof window === 'undefined' || !runtimeContinuationKey) return
    try {
      sessionStorage.removeItem(runtimeContinuationKey)
    } catch {
      // Ignore unavailable storage.
    }
  }, [runtimeContinuationKey])

  const clearShopperClientState = useCallback(() => {
    clearRuntimeContinuation()
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(`vt_store_session:${merchantSlug}:${experienceSlug || 'store'}`)
      } catch {
        // Ignore unavailable storage.
      }
    }
    setPrivacyAccepted(false)
    setSession(null)
    setPhotoPreview(undefined)
    setPhotoReady(false)
    setPhotoUploading(false)
    setRecommending(false)
    setRecommendations([])
    setCatalogFrames([])
    setCatalogFramesLoaded(false)
    setCatalogFramesLoading(false)
    setCatalogFramesError(null)
    setCatalogExpanded(false)
    setDecisionResultToken(null)
    setSelectedIds([])
    setSelectionSaved(false)
    setSelectionSaving(false)
    setCompareStarted(false)
    setFaceGeometry(null)
    setFaceDetection(null)
    setResumeBatchId(null)
    setResumeTryOnTasks([])
    setGuestCompareUnlocked(false)
    setErrorMessage(null)
  }, [clearRuntimeContinuation, experienceSlug, merchantSlug])

  const loadCatalogFrames = useCallback(async (): Promise<StoreCatalogFrame[] | null> => {
    if (catalogFramesLoaded) return catalogFrames
    setCatalogFramesLoading(true)
    setCatalogFramesError(null)
    try {
      const query = new URLSearchParams({ includeCatalogFrames: '1' })
      if (experienceSlug) query.set('experienceSlug', experienceSlug)
      const response = await fetch(
        `/api/store/merchants/${encodeURIComponent(merchantSlug)}?${query.toString()}`,
        { cache: 'no-store' },
      )
      const json = await response.json()
      const rows = json?.data?.catalogFrames
      if (!response.ok || !json?.success || !Array.isArray(rows)) {
        throw new Error('Could not load the rest of this Store catalog.')
      }
      const validFrames = rows.filter((frame): frame is StoreCatalogFrame =>
        Boolean(frame && typeof frame === 'object'
          && typeof frame.id === 'string'
          && typeof frame.name === 'string'),
      )
      setCatalogFrames(validFrames)
      setCatalogFramesLoaded(true)
      return validFrames
    } catch (error) {
      setCatalogFramesError(error instanceof Error ? error.message : 'Could not load the rest of this Store catalog.')
      return null
    } finally {
      setCatalogFramesLoading(false)
    }
  }, [catalogFrames, catalogFramesLoaded, experienceSlug, merchantSlug])

  const navigateToFreshKioskEntry = useCallback((reason: 'manual' | 'idle') => {
    if (typeof window === 'undefined') return
    const kioskPath = experienceSlug
      ? `/${locale}/c/${encodeURIComponent(merchantSlug)}/${encodeURIComponent(experienceSlug)}/kiosk`
      : `/${locale}/store/${encodeURIComponent(merchantSlug)}/kiosk`
    const cleanUrl = new URL(kioskPath, window.location.origin)
    cleanUrl.searchParams.set('kioskReset', `${Date.now()}-${Math.random().toString(36).slice(2)}`)
    cleanUrl.searchParams.set('kioskResetReason', reason)
    // A new document navigation truncates the browser's forward list. replaceState
    // (or location.replace) only edits the current entry and preserves old Result URLs.
    window.location.assign(`${cleanUrl.pathname}${cleanUrl.search}`)
  }, [experienceSlug, locale, merchantSlug])

  const resetKiosk = useCallback(async (reason: 'manual' | 'idle') => {
    if (!kioskMode || kioskResetInFlight.current) return
    kioskResetInFlight.current = true
    setKioskResetting(true)
    const activeSession = session ?? kioskPendingSession.current
    if (activeSession) kioskPendingSession.current = activeSession
    clearShopperClientState()
    try {
      const response = await fetch('/api/store/sessions/kiosk-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug,
          experienceSlug: experienceSlug || 'store',
          ...(activeSession ? { merchantSessionId: activeSession.merchantSessionId } : {}),
        }),
        cache: 'no-store',
      })
      if (!response.ok) throw new Error('Kiosk reset was not confirmed by the server')
      kioskPendingSession.current = null
      kioskResetSafetyLatch.current = false
      setKioskResetSafetyLatched(false)
      navigateToFreshKioskEntry(reason)
      return
    } catch {
      kioskResetSafetyLatch.current = true
      setKioskResetSafetyLatched(true)
      setErrorMessage('Private session reset could not be confirmed. Retry New shopper before allowing the next person to use this kiosk.')
      kioskResetInFlight.current = false
      setKioskResetting(false)
      return
    }
    kioskPendingSession.current = null
    setKioskNotice(reason === 'idle' ? 'For privacy, this kiosk reset after inactivity. Start a new session when you are ready.' : 'Previous shopper data was cleared. Ready for the next shopper.')
    kioskResetInFlight.current = false
    setKioskResetting(false)
  }, [clearShopperClientState, experienceSlug, kioskMode, merchantSlug, navigateToFreshKioskEntry, session])

  const persistRuntimeContinuation = useCallback((batchId = resumeBatchId, tryOnTasks = resumeTryOnTasks) => {
    if (
      typeof window === 'undefined' ||
      kioskMode ||
      !runtimeContinuationKey ||
      !session ||
      !photoPreview ||
      !isPersistablePreviewUrl(photoPreview) ||
      recommendations.length === 0 ||
      selectedIds.length === 0 ||
      !selectionSaved
    ) return

    const value: RuntimeContinuationState = {
      merchantId: session.merchantId,
      merchantSessionId: session.merchantSessionId,
      expiresAt: session.expiresAt,
      photoPreview,
      recommendations,
      selectedIds,
      selectionSaved: true,
      batchId,
      tryOnTasks,
    }
    try {
      sessionStorage.setItem(
        runtimeContinuationKey,
        serializeMerchantRuntimeContinuationState({
          ...value,
          selectionSaved: true,
        }),
      )
    } catch {
      // Ignore unavailable or quota-limited storage.
    }
  }, [kioskMode, photoPreview, recommendations, resumeBatchId, resumeTryOnTasks, runtimeContinuationKey, selectedIds, selectionSaved, session])

  useEffect(() => {
    let cancelled = false

    async function loadMerchant() {
      if (initialPublicMerchant) {
        setMerchant(initialPublicMerchant)
        if (initialPublicMerchant.catalogFrames) {
          setCatalogFrames(initialPublicMerchant.catalogFrames)
          setCatalogFramesLoaded(true)
        }
        setLoadState('ready')
        return
      }

      setLoadState('loading')
      setErrorMessage(null)
      try {
        const query = experienceSlug ? `?experienceSlug=${encodeURIComponent(experienceSlug)}` : ''
        const res = await fetch(`/api/store/merchants/${encodeURIComponent(merchantSlug)}${query}`)
        const json = await res.json()
        if (cancelled) return

        if (!res.ok || !json.success) {
          setLoadState(res.status === 403 || res.status === 404 ? 'unavailable' : 'error')
          setErrorMessage(json.error || t('errors.unavailable'))
          return
        }

        setMerchant(json.data)
        if (Array.isArray(json.data.catalogFrames)) {
          setCatalogFrames(json.data.catalogFrames)
          setCatalogFramesLoaded(true)
        }
        setLoadState('ready')
      } catch {
        if (!cancelled) {
          setLoadState('error')
          setErrorMessage(t('errors.generic'))
        }
      }
    }

    loadMerchant()
    return () => {
      cancelled = true
    }
  }, [merchantSlug, experienceSlug, t, initialPublicMerchant])

  useEffect(() => {
    if (!merchant || typeof window === 'undefined' || !runtimeContinuationKey || !merchantContinuationPath) return
    if (kioskMode) {
      clearRuntimeContinuation()
      return
    }
    const params = new URLSearchParams(window.location.search)
    if (!params.has('merchantContinuation')) return
    const current = getMerchantContinuationFromUrl(`${window.location.pathname}${window.location.search}`)
    if (current?.canonicalReturnPath !== merchantContinuationPath) return

    try {
      const raw = sessionStorage.getItem(runtimeContinuationKey)
      if (!raw) return
      const parsedJson = JSON.parse(raw) as unknown
      const value = parseMerchantRuntimeContinuationState(parsedJson)
      if (!value) {
        sessionStorage.removeItem(runtimeContinuationKey)
        return
      }

      const validRecommendations = value.recommendations.filter((frame): frame is RecommendedFrame =>
        Boolean(frame && typeof frame === 'object' && typeof (frame as RecommendedFrame).id === 'string'),
      )
      if (validRecommendations.length === 0 || value.selectedIds.length === 0) return

      setSession({
        merchantId: value.merchantId,
        merchantSessionId: value.merchantSessionId,
        expiresAt: value.expiresAt,
      })
      setPrivacyAccepted(true)
      setPhotoPreview(value.photoPreview)
      setPhotoReady(true)
      setRecommendations(validRecommendations)
      setSelectedIds(value.selectedIds)
      setSelectionSaved(true)
      if (value.selectedIds.some((id) => !validRecommendations.some((frame) => frame.id === id))) {
        void loadCatalogFrames()
      }
      setResumeBatchId(value.batchId)
      setResumeTryOnTasks(value.tryOnTasks)
      setGuestCompareUnlocked(true)
    } catch {
      // Ignore malformed same-tab state and let the shopper restart cleanly.
    }
  }, [clearRuntimeContinuation, kioskMode, loadCatalogFrames, merchant, merchantContinuationPath, runtimeContinuationKey])

  useEffect(() => {
    if (!experienceSlug || typeof window === 'undefined') return

    const current = new URLSearchParams(window.location.search)
    const preserved = new URLSearchParams()
    for (const key of ['source', 'medium', 'campaign', 'surface', 'utm_source', 'utm_medium', 'utm_campaign']) {
      const value = current.get(key)
      if (value) preserved.set(key, value)
    }
    const query = preserved.toString()
    setStoreContinuationQuery(query ? `?${query}` : '')
  }, [experienceSlug])

  const ensureSession = useCallback(async (): Promise<SessionState | null> => {
    if (kioskMode && kioskResetSafetyLatch.current) {
      setErrorMessage('Private session reset could not be confirmed. Retry New shopper before starting another session.')
      return null
    }
    if (session) return session

    setSessionStarting(true)
    setErrorMessage(null)
    if (kioskMode && !kioskOrphanCleanupConfirmed.current) {
      try {
        const cleanup = await fetch('/api/store/sessions/kiosk-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ merchantSlug, experienceSlug: experienceSlug || 'store' }),
          cache: 'no-store',
        })
        if (!cleanup.ok) throw new Error('Orphan session cleanup was not confirmed')
        kioskOrphanCleanupConfirmed.current = true
      } catch {
        kioskResetSafetyLatch.current = true
        setKioskResetSafetyLatched(true)
        setErrorMessage('Private session reset could not be confirmed. Retry New shopper before starting another session.')
        setSessionStarting(false)
        return null
      }
    }

    try {
      const res = await fetch('/api/store/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug,
          ...(experienceSlug ? { experienceSlug } : {}),
          locale,
          deviceType: deviceTypeLabel(),
          acquisition: captureStoreAcquisition(),
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setErrorMessage(json.error || t('errors.session'))
        return null
      }

      const next: SessionState = {
        merchantId: json.data.merchantId,
        merchantSessionId: json.data.merchantSessionId,
        expiresAt: json.data.expiresAt,
      }
      setSession(next)
      if (!kioskMode) {
        try {
          sessionStorage.setItem(`vt_store_session:${merchantSlug}:${experienceSlug || 'store'}`, JSON.stringify(next))
        } catch {
          // ignore
        }
      }
      return next
    } catch {
      setErrorMessage(t('errors.session'))
      return null
    } finally {
      setSessionStarting(false)
    }
  }, [session, merchantSlug, experienceSlug, locale, kioskMode, t])

  const runRecommendations = useCallback(
    async (activeSession: SessionState, file: File) => {
      setRecommending(true)
      setErrorMessage(null)
      setRecommendations([])
      setCatalogFrames([])
      setCatalogFramesLoaded(false)
      setCatalogFramesError(null)
      setCatalogExpanded(false)
      setDecisionResultToken(null)
      setSelectedIds([])
      setSelectionSaved(false)

      let measuredShape: string | undefined
      let faceAspectRatio: number | undefined
      let geometryAnalysis: {
        status?: 'measured' | 'unavailable'
        measuredShape?: string
        alternativeShapes?: string[]
        measuredConfidence?: number
        qualityScore?: number
        ratios?: {
          faceAspectRatio?: number
          jawToCheekWidth?: number
          foreheadToCheekWidth?: number
        }
      } | undefined

      try {
        const landmark = await analyzeFaceLandmarkFile(file)
        setFaceGeometry(landmark.geometry)
        setFaceDetection(landmark.detection)
        geometryAnalysis = {
          status: landmark.geometry.status,
          measuredShape: landmark.geometry.measuredShape,
          alternativeShapes: landmark.geometry.alternativeShapes,
          measuredConfidence: landmark.geometry.measuredConfidence,
          qualityScore: landmark.geometry.qualityScore,
          ratios: {
            faceAspectRatio: landmark.geometry.ratios?.faceAspectRatio,
            jawToCheekWidth: landmark.geometry.ratios?.jawToCheekWidth,
            foreheadToCheekWidth: landmark.geometry.ratios?.foreheadToCheekWidth,
          },
        }
        if (landmark.geometry.status === 'measured') {
          measuredShape = landmark.geometry.measuredShape
          faceAspectRatio = landmark.geometry.ratios?.faceAspectRatio
        }
      } catch {
        // Fall back to catalog-only ranking when on-device analysis fails.
        setFaceGeometry(null)
        setFaceDetection(null)
      }

      try {
        const res = await fetch('/api/store/sessions/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            merchantSlug,
            merchantSessionId: activeSession.merchantSessionId,
            ...(showBrief && filters ? { stylist: filters } : {}),
            measuredShape,
            faceAspectRatio,
            geometryAnalysis,
            locale,
            deviceType: deviceTypeLabel(),
            clientActionId: `rec:${activeSession.merchantSessionId}:${Date.now()}`,
          }),
        })
        const json = await res.json()
        if (!res.ok || !json.success) {
          setErrorMessage(json.error || t('errors.recommend'))
          return
        }
        if (showBrief && (json.data.stylistStatus !== 'MATCH' || !json.data.frames?.length)) {
          setErrorMessage('No eligible frames returned. Remove the photo and try again.')
          return
        }
        setRecommendations(json.data.frames || [])
        setCatalogFrames([])
        setCatalogFramesLoaded(false)
        setCatalogFramesError(null)
        setCatalogExpanded(false)
        setDecisionResultToken(typeof json.data.decisionResult?.token === 'string' ? json.data.decisionResult.token : null)
      } catch {
        setErrorMessage(t('errors.recommend'))
      } finally {
        setRecommending(false)
      }
    },
    [merchantSlug, locale, t, showBrief, filters],
  )

  const handleAcceptPrivacy = async () => {
    if (kioskResetting || kioskPendingSession.current || kioskResetSafetyLatch.current) return
    const created = await ensureSession()
    if (created) {
      setPrivacyAccepted(true)
      if (showBrief) void loadCatalogFrames()
    }
  }

  const scrollToFeaturedFrames = useCallback(() => {
    featuredFramesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const handleImageSelect = async (file: File, preview: string) => {
    if (showBrief) {
      setCompareStarted(false)
      setResumeTryOnTasks([])
    }
    clearRuntimeContinuation()
    setResumeBatchId(null)
    setPhotoPreview(preview)
    setPhotoReady(false)
    setRecommendations([])
    setCatalogFrames([])
    setCatalogFramesLoaded(false)
    setCatalogFramesError(null)
    setCatalogExpanded(false)
    setDecisionResultToken(null)
    setSelectedIds([])
    setSelectionSaved(false)
    setFaceGeometry(null)
    setFaceDetection(null)
    setErrorMessage(null)

    const activeSession = await ensureSession()
    if (!activeSession) return

    setPhotoUploading(true)
    try {
      const formData = new FormData()
      formData.set('photo', file)
      formData.set('merchantSlug', merchantSlug)
      formData.set('merchantSessionId', activeSession.merchantSessionId)
      formData.set('locale', locale)
      formData.set('deviceType', deviceTypeLabel())

      const res = await fetch('/api/store/sessions/photo', {
        method: 'POST',
        body: formData,
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setErrorMessage(json.error || t('errors.upload'))
        setPhotoPreview(undefined)
        return
      }

      setPhotoPreview(json.data.previewUrl || preview)
      setPhotoReady(true)
      await runRecommendations(activeSession, file)
    } catch {
      setErrorMessage(t('errors.upload'))
      setPhotoPreview(undefined)
    } finally {
      setPhotoUploading(false)
    }
  }

  // Approved synthetic asset, served unchanged so prepared results match the profile.
  const handleDemoShopper = async () => {
    if (!showBrief || !filters?.preparedOnly || loadingSample || photoUploading || recommending) return
    const sample = '/assets/demo/visutry-demo-shopper-v1.png'
    setLoadingSample(true)
    setErrorMessage(null)
    try {
      const response = await fetch(sample)
      if (!response.ok) throw new Error('Missing sample')
      const blob = await response.blob()
      if (blob.type !== 'image/png' || blob.size !== 2116057) throw new Error('Unexpected sample')
      await handleImageSelect(new File([blob], 'visutry-demo-shopper-v1.png', { type: 'image/png' }), sample)
    } catch {
      setErrorMessage('The demo portrait could not be loaded. Please retry.')
    } finally {
      setLoadingSample(false)
    }
  }

  const handleImageRemove = () => {
    if (showBrief) {
      setFilters(null)
      setErrorMessage(null)
      setResumeTryOnTasks([])
      setCompareStarted(false)
      void loadCatalogFrames()
    }
    clearRuntimeContinuation()
    setResumeBatchId(null)
    setPhotoPreview(undefined)
    setPhotoReady(false)
    setRecommendations([])
    setCatalogFrames([])
    setCatalogFramesLoaded(false)
    setCatalogFramesError(null)
    setCatalogExpanded(false)
    setDecisionResultToken(null)
    setSelectedIds([])
    setSelectionSaved(false)
    setFaceGeometry(null)
    setFaceDetection(null)
  }

  const frameSelectionContext = {
    guestSponsoredTryOnLimit: merchant?.guestSponsoredTryOnLimit ?? null,
    guestCompareUnlocked,
  }

  const toggleFrame = (frameId: string) => {
    clearRuntimeContinuation()
    setResumeBatchId(null)
    setSelectionSaved(false)
    setSelectedIds((current) => {
      if (current.includes(frameId)) {
        return current.filter((id) => id !== frameId)
      }
      const max = maxSelectableStoreFrames(merchant?.experiencePolicy ?? {
        tryOnEnabled: true,
        compareEnabled: true,
        maxCompareFrames: 2,
        inquiryEnabled: false,
      }, frameSelectionContext)
      if (current.length >= max) return current
      return [...current, frameId]
    })
  }

  const handleConfirmSelection = async () => {
    if (!session || selectedIds.length === 0) return
    setSelectionSaving(true)
    setErrorMessage(null)
    try {
      const res = await fetch('/api/store/sessions/select-frames', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug,
          merchantSessionId: session.merchantSessionId,
          frameIds: selectedIds,
          locale,
          deviceType: deviceTypeLabel(),
          clientActionId: `sel:${session.merchantSessionId}:${selectedIds.join(',')}`,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setErrorMessage(json.error || t('errors.select'))
        return
      }
      setSelectionSaved(true)
    } catch {
      setErrorMessage(t('errors.select'))
    } finally {
      setSelectionSaving(false)
    }
  }

  const scrollToTryOn = useCallback(() => {
    tryOnSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  useEffect(() => {
    if (!selectionSaved || typeof window === 'undefined') return
    const frame = window.requestAnimationFrame(() => scrollToTryOn())
    return () => window.cancelAnimationFrame(frame)
  }, [selectionSaved, scrollToTryOn])

  useEffect(() => {
    persistRuntimeContinuation()
  }, [persistRuntimeContinuation])

  useEffect(() => {
    if (!kioskMode || typeof window === 'undefined') return
    const resetUrl = new URL(window.location.href)
    const resetMarker = resetUrl.searchParams.get('kioskReset')
    if (!resetMarker) return
    const reason = resetUrl.searchParams.get('kioskResetReason')
    setKioskNotice(reason === 'idle'
      ? 'For privacy, this kiosk reset after inactivity. Start a new session when you are ready.'
      : 'Previous shopper data was cleared. Ready for the next shopper.')
    resetUrl.searchParams.delete('kioskReset')
    resetUrl.searchParams.delete('kioskResetReason')
    window.history.replaceState({}, '', `${resetUrl.pathname}${resetUrl.search}`)
  }, [kioskMode])

  useEffect(() => {
    if (!kioskMode || typeof window === 'undefined') return
    let timer = 0
    const arm = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { void resetKiosk('idle') }, kioskIdleTimeoutSeconds * 1000)
    }
    const activityEvents = ['pointerdown', 'touchstart', 'keydown'] as const
    arm()
    activityEvents.forEach((name) => window.addEventListener(name, arm, { passive: true }))
    return () => {
      window.clearTimeout(timer)
      activityEvents.forEach((name) => window.removeEventListener(name, arm))
    }
  }, [kioskIdleTimeoutSeconds, kioskMode, resetKiosk])

  useEffect(() => {
    if (!kioskMode || typeof window === 'undefined') return
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      document.documentElement.style.visibility = 'hidden'
      const cleanUrl = new URL(window.location.href)
      cleanUrl.searchParams.set('deliveryProfile', 'kiosk')
      cleanUrl.searchParams.delete('merchantContinuation')
      window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}`)
      window.location.reload()
    }
    window.addEventListener('pageshow', handlePageShow)
    return () => window.removeEventListener('pageshow', handlePageShow)
  }, [kioskMode])

  const handleContinuationBatchId = useCallback((batchId: string) => {
    setResumeBatchId(batchId)
    persistRuntimeContinuation(batchId, resumeTryOnTasks)
  }, [persistRuntimeContinuation, resumeTryOnTasks])

  const handleTryOnTasksChange = useCallback((tasks: MerchantRuntimeTryOnTaskRef[]) => {
    setResumeTryOnTasks((current) => {
      const currentKey = current.map((task) => `${task.merchantFrameId}:${task.taskId}`).sort().join(',')
      const nextKey = tasks.map((task) => `${task.merchantFrameId}:${task.taskId}`).sort().join(',')
      return currentKey === nextKey ? current : tasks
    })
  }, [])

  if (loadState === 'loading') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-2 text-gray-600">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>{t('loading')}</span>
        </div>
      </div>
    )
  }

  if (loadState !== 'ready' || !merchant) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Store className="mx-auto mb-4 h-10 w-10 text-gray-400" />
        <h1 className="text-2xl font-semibold text-gray-900">{t('errors.unavailableTitle')}</h1>
        <p className="mt-2 text-gray-600">{errorMessage || t('errors.unavailable')}</p>
      </div>
    )
  }

  const enabledJourneyStages = merchant.decisionJourney?.enabledStages ?? DEFAULT_DECISION_JOURNEY_POLICY.enabledStages
  const journeyProgress = resolveStoreJourneyProgress({
    enabledStages: enabledJourneyStages,
    photoReady,
    recommendationReady: recommendations.length > 0,
    selectionContinued: selectionSaved,
    compareStarted,
  })
  const maxSelectableFrames = maxSelectableStoreFrames(merchant.experiencePolicy, {
    guestSponsoredTryOnLimit: merchant.guestSponsoredTryOnLimit,
    guestCompareUnlocked,
  })
  const selectedFrames = (catalogFramesLoaded ? catalogFrames : recommendations)
    .filter((frame) => selectedIds.includes(frame.id))
  const recommendedFrameIds = new Set(recommendations.map((frame) => frame.id))
  const additionalCatalogFrames = catalogFrames.filter((frame) => !recommendedFrameIds.has(frame.id))
  const canExploreCatalog = catalogFramesLoaded
    ? additionalCatalogFrames.length > 0
    : merchant.activeFrameCount > recommendations.length
  const isCampaign = merchant.experience?.type === 'CAMPAIGN'
  const continuationText = (key: string, fallback: string) => t.has(key) ? t(key) : fallback
  const fitProfileCopy: StoreFitProfileCopy = {
    eyebrow: continuationText('fitProfile.eyebrow', 'Lightweight fit guidance'),
    title: continuationText('fitProfile.title', 'Your fit profile'),
    detected: continuationText('fitProfile.detected', '✓ Fit profile detected'),
    analyzing: continuationText('fitProfile.analyzing', 'Building your fit profile…'),
    unavailableTitle: continuationText('fitProfile.unavailableTitle', 'Fit profile not available yet'),
    unavailableBody: continuationText('fitProfile.unavailableBody', 'We could not read a fit profile from this photo, so recommendations use the available frame details.'),
    profileLabel: continuationText('fitProfile.profileLabel', 'Face / fit summary'),
    whyTitle: continuationText('fitProfile.whyTitle', 'Why these frames'),
    mapAlt: continuationText('fitProfile.mapAlt', 'Your photo with a subtle fit map'),
    mapFallback: continuationText('fitProfile.mapFallback', 'Fit map unavailable'),
  }
  const exploreAllFramesLabel = continuationText('recommend.exploreAllFrames', 'Explore all frames')
  const hideOtherFramesLabel = continuationText('recommend.hideOtherFrames', 'Hide other frames')
  const moreFramesTitle = continuationText('recommend.moreFramesTitle', 'More frames from this Store')
  const moreFramesBody = continuationText('recommend.moreFramesBody', 'Recommended frames stay above; explore the rest of this Store here.')
  const catalogLoadingLabel = continuationText('recommend.catalogLoading', 'Loading Store frames…')
  const stepChooseFrames = continuationText('steps.chooseFrames', 'Choose frames')
  const stepStartTryOn = continuationText('steps.startTryOn', 'Start Try-On')
  const journeyLabels: Record<DecisionJourneyStage, string> = {
    FACE_ANALYSIS: t('upload.title'),
    FIT_PROFILE: continuationText('fitProfile.title', 'Fit profile'),
    RECOMMENDATION: stepChooseFrames,
    TRY_ON: stepStartTryOn,
    COMPARE: continuationText('tryOn.compareTitle', 'Compare'),
  }
  const journeyStageNumber = (stage: DecisionJourneyStage) => enabledJourneyStages.indexOf(stage) + 1
  const selectionCtaState = resolveStoreSelectionCtaState({
    selectionContinued: selectionSaved,
    tryOnEnabled: merchant.experiencePolicy.tryOnEnabled,
  })
  const selectionCtaLabel = selectionCtaState === 'continue-to-try-on'
    ? continuationText('recommend.continue', 'Continue to Try-On')
    : selectionCtaState === 'try-on-selected'
      ? (maxSelectableFrames === 1
        ? continuationText('recommend.tryOnThisFrame', 'Try On This Frame')
        : continuationText('recommend.tryOnSelected', 'Try on selected frames'))
      : t('recommend.confirm', { count: selectedIds.length })
  const selectionBusyLabel = selectionCtaState === 'save-selection'
    ? t('recommend.saving')
    : continuationText('recommend.preparing', 'Preparing your try-on…')
  const decisionResultHref = decisionResultToken
    ? `/${locale}/result/${encodeURIComponent(decisionResultToken)}${kioskMode ? '?deliveryProfile=kiosk' : ''}`
    : null
  const presentationAcquisition = captureStoreAcquisition()
  const presentationMode = resolvePresentationMode({
    experienceType: merchant.experience?.type || 'STORE',
    persistedPresentationMode: merchant.experience?.presentationMode,
    acquisitionSurface:
      presentationAcquisition.source === 'visutry' && presentationAcquisition.medium === 'internal'
        ? presentationAcquisition.surface
        : null,
  })
  const presentationCopy: ExperiencePresentationCopy = {
    storeLabel: t('experience.storeLabel'),
    campaignLabel: t('experience.campaignLabel'),
    storeSubhead: t('experience.storeSubhead'),
    storeHero: t('experience.storeHero'),
    heroBody: t('experience.heroBody'),
    referenceCatalog: t('experience.referenceCatalog'),
    liveCatalog: t('experience.liveCatalog'),
    featuredEyebrow: t('experience.featuredEyebrow'),
    featuredTitle: t('experience.featuredTitle'),
    featuredDescription: t('experience.featuredDescription'),
    storeCta: t('experience.storeCta'),
    campaignCta: t('experience.campaignCta'),
    actionCta: t('experience.actionCta'),
    ctaSupport: t('experience.ctaSupport'),
    privacyTitle: t('privacy.title'),
    privacyBody: t('privacy.body'),
    privacyPoint1: t('privacy.point1'),
    privacyPoint2: t('privacy.point2'),
    privacyPoint3: t('privacy.point3'),
    privacyPublicNoticeLabel: t('experience.privacyPublicNoticeLabel'),
    privacyPublicNotice: t('privacy.publicPocNotice'),
    privacyAccept: t('privacy.accept'),
    privacyStarting: t('privacy.starting'),
    privacyHint: t('experience.privacyHint'),
    poweredBy: t('experience.poweredBy'),
    uploadTitle: t('upload.title'),
    recommendTitle: t('recommend.title'),
    tryOnTitle: merchant.experiencePolicy.tryOnEnabled ? t('tryOn.title') : t('recommend.title'),
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f7f8fb] text-slate-950">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[540px] bg-[radial-gradient(circle_at_78%_18%,rgba(191,219,254,0.42),transparent_33%),radial-gradient(circle_at_16%_8%,rgba(254,243,199,0.42),transparent_30%)]" />
      <div className="relative mx-auto max-w-[1440px] px-5 pb-10 pt-5 sm:px-8 lg:px-10">
        <header className="flex items-center justify-between gap-3 rounded-3xl border border-white/80 bg-white/75 px-5 py-4 shadow-[0_18px_60px_rgba(15,23,42,0.06)] backdrop-blur-xl sm:px-7">
          <MerchantMark merchant={merchant} accent={accent} />
          {kioskMode ? <button type="button" onClick={() => void resetKiosk('manual')} disabled={kioskResetting} className="min-h-12 touch-manipulation rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-60" aria-label="Start over and clear this shopper">{kioskResetting ? 'Resetting…' : 'New shopper'}</button> : null}
        </header>

        {kioskNotice ? <p role="status" aria-live="polite" className="mx-auto mt-4 max-w-4xl rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{kioskNotice}</p> : null}

        {!privacyAccepted ? (
          <ExperiencePresentationShell
            mode={presentationMode}
            merchant={merchant}
            accent={accent}
            featuredFrames={merchant.featuredFrames}
            copy={presentationCopy}
            publicPocStorage={publicPocStorage}
            sessionStarting={sessionStarting}
            runtimeBlocked={kioskResetSafetyLatched}
            errorMessage={errorMessage}
            onStartRuntime={handleAcceptPrivacy}
            onShoppingCta={scrollToFeaturedFrames}
            featuredFramesRef={featuredFramesRef}
          />
        ) : (
          <main className="py-7 sm:py-10">
            <section aria-label="Shopper journey progress" className="mx-auto mb-7 grid max-w-4xl grid-cols-2 items-center gap-2 rounded-2xl border border-white bg-white/80 p-3 shadow-sm backdrop-blur sm:gap-3 sm:px-5 lg:flex lg:gap-6">
              {journeyProgress.map((step, index) => <span key={step.stage} className="contents">
                {index > 0 ? <div className="hidden h-px flex-1 bg-slate-200 lg:block" /> : null}
                <JourneyStep number={index + 1} label={journeyLabels[step.stage]} active={step.active} complete={step.complete} accent={accent} />
              </span>)}
            </section>

            <div className={`grid gap-6 ${recommendations.length > 0 ? 'xl:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
              <div className="space-y-6">
                {showBrief && session && !photoPreview && catalogFramesError && (
                  <button type="button" className="text-sm text-blue-700" onClick={() => void loadCatalogFrames()}>Retry loading catalog filters</button>
                )}
                {showBrief && session && !photoPreview && !loadingSample && (
                  <DemoStylistBrief
                    merchantSessionId={session.merchantSessionId}
                    merchantSlug={merchantSlug}
                    catalog={catalogFrames}
                    onApply={setFilters}
                  />
                )}
                {showBrief && photoPreview && <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">
                  Demo samples only. Previews are prepared images, not generated from this photo.
                  Change filters in a new tab to keep this selection open.
                </p>}
                {showBrief && filters?.preparedOnly && <div className="rounded-2xl bg-white p-5">
                  <p className="mb-3 text-sm text-slate-700">Continue with the VisuTry sample portrait. No personal photo is required.</p>
                  {photoPreview && !loadingSample ? (
                    <a href="/en/store/visutry-demo-optical?stylist=1" target="_blank" rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center font-semibold text-blue-700 underline">
                      Change filters in a new tab
                    </a>
                  ) : <button type="button" disabled={loadingSample || photoUploading || recommending}
                    onClick={handleDemoShopper}
                    className="min-h-12 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-60">
                    {loadingSample || photoUploading || recommending ? 'Preparing your shortlist…' : 'Use demo portrait'}
                  </button>}
                  {errorMessage && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage}</p>}
                </div>}
                {!showBrief && <section className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white p-5 shadow-[0_22px_70px_rgba(15,23,42,0.07)] sm:p-7">
                  <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                    <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Step {journeyStageNumber('FACE_ANALYSIS')}</p>
                      <h1 className="mt-2 font-serif text-2xl font-semibold text-slate-950 sm:text-3xl">{t('upload.title')}</h1>
                      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{t('upload.guidance')}</p>
                    </div>
                    <span className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" />Private session</span>
                  </div>
                  <ImageUpload
                    label={t('upload.label')}
                    description={t('upload.description')}
                    iconType="user"
                    preserveOriginalBytes={merchant?.isCanonicalVisuTryDemo === true}
                    height="h-[340px] sm:h-[460px]"
                    currentImage={photoPreview}
                    loading={photoUploading || recommending}
                    loadingText={photoUploading ? t('upload.uploading') : recommending ? t('recommend.analyzing') : t('upload.uploading')}
                    onImageSelect={handleImageSelect}
                    onImageRemove={handleImageRemove}
                  />
                  {errorMessage ? <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{errorMessage}</p> : null}
                </section>}

                {enabledJourneyStages.includes('FIT_PROFILE') && photoReady && (recommending || recommendations.length > 0) ? (
                  <StoreFitProfile
                    photoPreview={photoPreview || ''}
                    geometry={faceGeometry}
                    detection={faceDetection}
                    analyzing={recommending}
                    copy={fitProfileCopy}
                  />
                ) : null}

                {photoReady && recommending ? (
                  <div className="flex min-h-36 items-center justify-center gap-3 rounded-[2rem] border border-slate-200 bg-white p-7 text-slate-600 shadow-sm">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    <span className="font-medium">{t('recommend.analyzing')}</span>
                  </div>
                ) : null}

                {photoReady && !recommending && recommendations.length > 0 ? (
                  <section className="rounded-[2rem] border border-slate-200/80 bg-white p-5 shadow-[0_22px_70px_rgba(15,23,42,0.07)] sm:p-7">
                    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Step {journeyStageNumber('RECOMMENDATION')} · {stepChooseFrames}</p>
                        <h2 className="mt-2 font-serif text-2xl font-semibold text-slate-950 sm:text-3xl">{t('recommend.title')}</h2>
                        <p className="mt-2 text-sm text-slate-500">{merchant.experiencePolicy.tryOnEnabled ? t('recommend.subtitle', { max: maxSelectableFrames }) : t('recommend.subtitleNoTryOn')}</p>
                      </div>
                      <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{t('recommend.curatedLabel')}</span>
                    </div>

                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {recommendations.map((frame, index) => {
                        const selected = selectedIds.includes(frame.id)
                        const priceLabel = formatPublicStorePrice(frame.price, frame.currency)
                        return (
                          <li key={frame.id}>
                            <button
                              type="button"
                              onClick={() => toggleFrame(frame.id)}
                              disabled={!selected && selectedIds.length >= maxSelectableFrames}
                              aria-pressed={selected}
                              aria-label={selected ? `Remove ${frame.name}` : `Select ${frame.name}`}
                              className={`group h-full w-full overflow-hidden rounded-2xl border bg-white text-left transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 ${selected ? 'border-transparent shadow-lg' : 'border-slate-200'}`}
                              style={selected ? { boxShadow: `0 0 0 2px ${accent}, 0 16px 35px rgba(15,23,42,0.1)` } : undefined}
                            >
                              <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-b from-white to-slate-50">
                                {publicMerchantImageUrl(frame.imageUrl) ? <Image src={publicMerchantImageUrl(frame.imageUrl)!} alt={frame.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-contain p-5 transition duration-300 group-hover:scale-[1.04]" unoptimized={shouldBypassMerchantImageOptimization(frame.imageUrl)} /> : <Glasses className="absolute inset-0 m-auto h-10 w-10 text-slate-300" aria-label={t('recommend.imageUnavailable')} />}
                                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-600 shadow-sm">#{index + 1}</span>
                                {selected ? <CheckCircle2 className="absolute right-3 top-3 h-6 w-6 rounded-full bg-white" style={{ color: accent }} /> : null}
                              </div>
                              <div className="p-4">
                                <div className="flex items-start justify-between gap-3">
                                  <p className="font-semibold text-slate-900">{frame.name}</p>
                                  {priceLabel ? <p className="shrink-0 text-right text-sm font-semibold text-slate-900">{priceLabel}</p> : null}
                                </div>
                                <p className="mt-1 text-xs font-medium uppercase tracking-[0.12em] text-slate-400">{frame.productBrand || merchant.name}</p>
                                <p className="mt-1 text-xs capitalize text-slate-400">{[frame.shape, frame.color, frame.widthClass].filter(Boolean).join(' · ')}</p>
                                <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{continuationText('recommend.reasonLabel', 'Why we recommend it')}</p>
                                <p className="mt-1 text-xs leading-5 text-slate-600">{frame.reason || continuationText('recommend.reasonFallback', 'Selected from this collection.')}</p>
                              </div>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ) : null}

                {photoReady && !recommending && recommendations.length > 0 && canExploreCatalog && !showBrief ? (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-label={moreFramesTitle}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{moreFramesTitle}</h3>
                        <p className="mt-1 text-sm text-slate-500">{moreFramesBody}</p>
                      </div>
                      <button
                        type="button"
                        aria-expanded={catalogExpanded}
                        onClick={() => {
                          const nextExpanded = !catalogExpanded
                          setCatalogExpanded(nextExpanded)
                          if (nextExpanded && !catalogFramesLoaded) void loadCatalogFrames()
                        }}
                        className="min-h-10 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
                      >
                        {catalogExpanded ? hideOtherFramesLabel : exploreAllFramesLabel}
                      </button>
                    </div>
                    {catalogExpanded ? (
                      <div className="mt-5">
                        {catalogFramesLoading ? <p role="status" className="py-4 text-sm text-slate-500">{catalogLoadingLabel}</p> : null}
                        {catalogFramesError ? <p role="alert" className="py-3 text-sm text-rose-700">{catalogFramesError}</p> : null}
                        {!catalogFramesLoading && !catalogFramesError && catalogFramesLoaded ? (
                          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {additionalCatalogFrames.map((frame) => {
                              const selected = selectedIds.includes(frame.id)
                              const priceLabel = formatPublicStorePrice(frame.price, frame.currency)
                              return (
                                <li key={frame.id}>
                                  <button
                                    type="button"
                                    onClick={() => toggleFrame(frame.id)}
                                    disabled={!selected && selectedIds.length >= maxSelectableFrames}
                                    aria-pressed={selected}
                                    aria-label={selected ? `Remove ${frame.name}` : `Select ${frame.name}`}
                                    className={`group flex h-full w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-50 ${selected ? 'border-blue-500 bg-blue-50/60 ring-1 ring-blue-300' : 'border-slate-200 bg-white'}`}
                                  >
                                    <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                                      {publicMerchantImageUrl(frame.imageUrl) ? <Image src={publicMerchantImageUrl(frame.imageUrl)!} alt={frame.name} fill sizes="80px" className="object-contain p-2" unoptimized={shouldBypassMerchantImageOptimization(frame.imageUrl)} /> : <Glasses className="absolute inset-0 m-auto h-6 w-6 text-slate-300" aria-hidden="true" />}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-sm font-semibold text-slate-900">{frame.name}</span>
                                      <span className="mt-1 block truncate text-xs text-slate-500">{[frame.shape, frame.color].filter(Boolean).join(' · ')}</span>
                                      {priceLabel ? <span className="mt-1 block text-xs font-semibold text-slate-700">{priceLabel}</span> : null}
                                    </span>
                                    {selected ? <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" /> : <span className="text-lg text-slate-400" aria-hidden="true">+</span>}
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        ) : null}
                      </div>
                    ) : null}
                  </section>
                ) : null}

                {recommendations.length > 0 && merchant.experiencePolicy.tryOnEnabled ? (
                  <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm xl:hidden">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">{selectionSaved ? continuationText('recommend.readyEyebrow', 'Ready when you are') : `Step ${journeyStageNumber('RECOMMENDATION')}`}</p>
                        <p className="mt-1 text-sm text-slate-500">{t('recommend.selectHint', { max: maxSelectableFrames, count: selectedIds.length })}</p>
                      </div>
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-sm font-bold text-blue-700">{selectedIds.length}</span>
                    </div>
                    <button
                      type="button"
                      data-selection-cta="mobile"
                      onClick={selectionSaved ? scrollToTryOn : handleConfirmSelection}
                      disabled={selectedIds.length === 0 || selectionSaving}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                      style={{ backgroundColor: accent }}
                    >
                      {selectionSaving ? <><Loader2 className="h-4 w-4 animate-spin" />{selectionBusyLabel}</> : <>{selectionCtaLabel}<ArrowRight className="h-4 w-4" /></>}
                    </button>
                  </div>
                ) : null}

                <div ref={tryOnSectionRef}>
                  {selectionSaved && session && merchant.experiencePolicy.tryOnEnabled ? (
                    <StoreTryOnComparePanel
                      merchantSlug={merchantSlug}
                      experienceType={merchant.experience?.type || 'STORE'}
                      experienceSlug={merchant.experience?.type === 'CAMPAIGN' ? merchant.experience.slug : undefined}
                      locale={locale}
                      merchantSessionId={session.merchantSessionId}
                      decisionResultToken={decisionResultToken}
                      selectedFrames={selectedFrames.map((frame) => ({ id: frame.id, name: frame.name, imageUrl: publicMerchantImageUrl(frame.imageUrl), productUrl: frame.productUrl, price: frame.price, currency: frame.currency, shape: frame.shape, productBrand: frame.productBrand }))}
                      photoPreview={photoPreview}
                      accent={accent}
                      experiencePolicy={merchant.experiencePolicy}
                      decisionJourneyStages={enabledJourneyStages}
                      onError={(message) => setErrorMessage(message || null)}
                      initialBatchId={resumeBatchId}
                      initialTasks={resumeTryOnTasks}
                      onContinuationBatchId={handleContinuationBatchId}
                      onTryOnTasksChange={handleTryOnTasksChange}
                      onCompareStarted={setCompareStarted}
                      decisionResultHref={decisionResultHref}
                    />
                  ) : null}
                </div>
                {showBrief && selectionSaved && compareStarted && <DemoMerchantPreview />}
              </div>

              {recommendations.length > 0 ? (
                <aside className="hidden xl:sticky xl:top-6 xl:block xl:self-start">
                  <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Your shortlist</p>
                        <p className="mt-1 text-sm text-slate-500">{t('recommend.selectHint', { max: maxSelectableFrames, count: selectedIds.length })}</p>
                      </div>
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-sm font-bold text-blue-700">{selectedIds.length}</span>
                    </div>
                    <div className="mt-5 space-y-2.5">
                      {selectedFrames.length > 0 ? selectedFrames.map((frame) => (
                        <div key={frame.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-2.5">
                          <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-white">{publicMerchantImageUrl(frame.imageUrl) ? <Image src={publicMerchantImageUrl(frame.imageUrl)!} alt="" fill sizes="64px" className="object-contain p-1.5" unoptimized={shouldBypassMerchantImageOptimization(frame.imageUrl)} /> : null}</div>
                          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{frame.name}</p><p className="mt-0.5 text-xs uppercase tracking-[0.1em] text-slate-400">{frame.productBrand || merchant.name}</p></div>
                          <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: accent }} />
                        </div>
                      )) : <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs leading-5 text-slate-400">Select the frames you want to see on your photo.</div>}
                    </div>
                    {selectedIds.length >= maxSelectableFrames ? <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900" role="status">{t('recommend.limitReached', { max: maxSelectableFrames })}</p> : null}
                    <button
                      type="button"
                      data-selection-cta="desktop"
                      onClick={selectionSaved ? scrollToTryOn : handleConfirmSelection}
                      disabled={selectedIds.length === 0 || selectionSaving}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                      style={{ backgroundColor: accent }}
                    >
                      {selectionSaving ? <><Loader2 className="h-4 w-4 animate-spin" />{selectionBusyLabel}</> : <>{selectionCtaLabel}<ArrowRight className="h-4 w-4" /></>}
                    </button>
                    {selectionSaved ? <div className="mt-4 flex gap-2 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><div><p className="font-semibold">{continuationText('recommend.readyTitle', 'Frames ready')}</p>{merchant.experiencePolicy.tryOnEnabled ? <p className="mt-0.5 text-xs leading-5">{continuationText('recommend.readyBody', 'Continue below to start your virtual try-on.')}</p> : null}{decisionResultHref ? <Link href={decisionResultHref} className="mt-2 inline-flex font-semibold text-emerald-900 underline underline-offset-2">Open your private result</Link> : null}</div></div> : null}
                  </div>
                </aside>
              ) : null}
            </div>

            {isCampaign ? (
              <section className="mt-8 rounded-[2rem] border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
                <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-slate-950 sm:text-3xl">{continuationText('continuation.title', 'Explore the full collection')}</h2>
                  </div>
                  <Link
                    href={`/${locale}/store/${merchantSlug}${storeContinuationQuery}`}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-blue-300 hover:text-blue-700"
                  >
                    {continuationText('continuation.cta', 'Visit the full Store')}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </section>
            ) : null}

          </main>
        )}
      </div>
    </div>
  )
}
