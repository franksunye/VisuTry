'use client'

import { reportDirections } from '@/lib/report-frame-directions'
import { reportOffer, type ReportKind } from './report-offer'
import { reportCopy } from './reportCopy'

import ui from './FaceStudio.module.css'
import { FaceMeasurements } from './FaceMeasurements'
import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Glasses,
  Info,
  Loader2,
  Lock,
  Sparkles,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { FACE_ANALYSIS_LAYOUT, getFaceShapeIcon } from '@/config/face-analysis'
import {
  FaceAnalysisMetric,
  FaceGeometryAnalysis,
  FaceAnalysisTaskResponse,
  FaceLandmarkPoint,
  FrameRecommendation,
  StyleTip,
} from '@/types/face-analysis'
import {
  detectFaceLandmarksFromImage,
  FaceLandmarkDetectionResult,
} from '@/lib/face-landmark-client'
import { FaceLandmarkMeshOverlay } from './FaceLandmarkMeshOverlay'
import { ReportBenefits, UnlockCreditsBanner } from './UnlockCreditsBanner'
import { FrameSearchSuggestions } from './FrameSearchSuggestions'
import { cn } from '@/utils/cn'
import { analytics } from '@/lib/analytics'
import { firstReportSignal } from '@/lib/face-report-measurement'
import { ContextualExperienceHandoff } from '@/components/distribution/ContextualExperienceHandoff'
import {
  getTopPickPresetById,
  getTopPickPresetForStyle,
  type GlassesPreset,
} from '@/config/glasses-presets'

interface FaceAnalysisResultProps {
  localPortrait?: string
  task: FaceAnalysisTaskResponse
  onUnlock: () => void
  isUnlocking?: boolean
  remainingCredits?: number
  onCreditsChanged?: () => void | Promise<unknown>
}

export function FaceAnalysisResult({
  task,
  localPortrait,
  onUnlock,
  isUnlocking,
  remainingCredits = 0,
  onCreditsChanged,
}: FaceAnalysisResultProps) {
  const params = useParams()
  const locale = (params.locale as string) || 'en'
  const labels = reportCopy(locale)
  const t = useTranslations('faceAnalysis.result')
  const basic = task.basicResult
  const full = task.reportUnlocked ? task.fullResult : null
  const teaser = task.lockedTeaser
  const confidencePercent = basic ? Math.round((basic.confidence ?? 0) * 100) : null
  const ShapeIcon = basic ? getFaceShapeIcon(basic.faceShape) : getFaceShapeIcon('oval')


  const isUnlocked = task.reportUnlocked && !!full
  const metrics = full?.metrics ?? []
  const recommended = full?.frameRecommendations ?? []
  const avoid = full?.avoidRecommendations ?? []
  const styleTips = full?.styleTips ?? []
  const tryOnStyles = full ? reportDirections(full).wear : []

  const studio = locale === 'en'
  const portrait = task.photoExpired ? null : task.userImageUrl || localPortrait
  const [meshVisible, setMeshVisible] = useState(false)
  const primaryUnlock = useRef<HTMLDivElement>(null)
  const reported = useRef(new Set<string>())
  const source = basic?.analysisSource
  const completed = !!basic && task.status === 'completed'
  useEffect(() => {
    if (!completed || (task.reportUnlocked && !isUnlocked)) return
    const record = (name: string) => {
      const key = task.id + ':' + name
      if (reported.current.has(key)) return
      reported.current.add(key)
      if (!firstReportSignal(task.id, name)) return
      try {
        analytics.trackCustomEvent(name, {
          product_path: 'face_analysis', site_locale: locale,
          analysis_source: source === 'ai-assisted' || source === 'algorithm-only' ? source : 'unknown',
          viewport: window.innerWidth <= 760 ? 'mobile' : 'desktop',
          photo_expired: !!task.photoExpired,
        })
      } catch { /* Optional telemetry cannot block report delivery. */ }
    }
    record(isUnlocked ? 'face_report_unlocked_view' : 'face_report_preview_view')
    const cta = primaryUnlock.current?.querySelector('a,button')
    if (isUnlocked || !cta || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
        record('face_report_unlock_visible')
        observer.disconnect()
      }
    }, { threshold: 0.5 })
    observer.observe(cta)
    return () => observer.disconnect()
  }, [completed, isUnlocked, task.id, task.reportUnlocked, task.photoExpired, source, locale])
  if (!basic) return null

  const geometry = full?.geometry ?? basic.geometry
  const hasMeasuredGeometry = geometry?.status === 'measured'
  const isAlgorithmOnly = basic.analysisSource === 'algorithm-only'
  const reportKind: ReportKind = isAlgorithmOnly ? 'measured'
    : teaser?.hasRankedAdvice && source === 'ai-assisted' ? 'ranked' : 'standard'
  const showPreview = locale === 'en' && task.status === 'completed' &&
    !task.reportUnlocked && basic.analysisSource === 'ai-assisted'
  const visibleStyles = isUnlocked ? tryOnStyles : teaserLabels(teaser?.bestFrames, 2)
  const previewBestFrames = showPreview ? visibleStyles : []
  const summaryFacts = metrics.length > 1 ? metrics.slice(1, 5) : fallbackMetricSummary(basic.keyFeatures ?? [])
  const heroFrames = isUnlocked ? tryOnStyles : previewBestFrames

  return (
    <div className={studio ? ui.result : 'space-y-4 sm:space-y-5'}>
      {studio ? (
        <>
          <section id="overview" className={cn(ui.hero, isUnlocked ? ui.full : ui.locked, 'scroll-mt-28')}>
            <div className={cn(ui.summary, 'flex flex-col')}>
              <h1 className={ui.eyebrow}>
                {isUnlocked ? <CheckCircle2 size={16} /> : <Lock size={16} />}
                {isAlgorithmOnly ? 'Your Face Shape Report' : 'Your AI Face Shape Report'}
              </h1>
              <h2 className={ui.title}>{isUnlocked ? <>Your <em>report.</em></> : <>Frame <em>preview.</em></>}</h2>
              {!isUnlocked && (
                <div className="order-last" ref={primaryUnlock} data-testid="face-analysis-primary-unlock">
                  <UnlockCreditsBanner reportId={task.id} reportKind={reportKind} onUnlock={onUnlock} isLoading={isUnlocking} faceShape={basic.faceShape}
                    previewBestFrames={previewBestFrames} />
                </div>
              )}
              <div className={cn(ui.pills, '!mt-0')}>
                <span className="sr-only">Your Face Shape</span>
                <span className="capitalize">{basic.faceShapeDisplayName?.replace(' Face', '') || basic.faceShape}
                  {confidencePercent !== null && <> · <span className="normal-case !p-0">{confidencePercent}% confidence</span></>}
                </span>
                {hasMeasuredGeometry && <span>{geometry.qualityScore}% photo quality</span>}
                {isAlgorithmOnly && <span>Landmark-only result</span>}
              </div>
              <p className={ui.body}>{full?.overview?.summary || basic.summary}</p>
              {isAlgorithmOnly && isUnlocked && <p className={ui.detail}>AI analysis was unavailable. This result uses on-device landmarks. Styling tips are general guidance.</p>}
              {metrics.length > 1 && (
                <dl className={ui.facts}>
                  {metrics.slice(1,5).map(metric => <div key={metric.id}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}
                </dl>
              )}
              {heroFrames.length > 0 && (
                <div className={isUnlocked ? ui.strip : ui.teasers}>
                  {heroFrames.map((name, index) => (
                    <figure key={index}>
                      {hasPresetImage(name) && <FramePresetProductImage preset={getTopPickPresetForStyle(name)} alt={name} />}
                      <figcaption className={isUnlocked && hasPresetImage(name) ? 'sr-only' : undefined}>{name}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
              {isUnlocked && (
                <>
                  <div className={ui.actions}>
                    <a className={ui.primary} href="#recommendations">{heroFrames.length === 4 ? 'See my four picks' : 'See my picks'} <ArrowRight /></a>
                    <Link className={ui.secondary} href="/en/try-on/glasses?source=face-analysis"
                      onClick={() => analytics.trackCustomEvent('face_analysis_direct_frame_try_on_click', {
                        source: 'report_overview', face_shape: basic.faceShape, product_path: 'virtual_try_on',
                      })}>Try my frame</Link>
                  </div>
                  <p className={ui.note}><CheckCircle2 size={16} /> Unlocked · View again from your dashboard</p>
                </>
              )}
            </div>
            <div className={cn(ui.portrait, !portrait && ui.privatePortrait)}>
              {portrait ? (
                <>
                  <Image src={portrait} alt={t('yourPhoto')} unoptimized fill sizes="(max-width: 760px) 100vw, 45vw" />
                  {(!isUnlocked || meshVisible) && (
                    <FaceLandmarkMeshOverlay imageUrl={portrait} light
                      className="pointer-events-none absolute inset-0 h-full w-full" />
                  )}
                  {isUnlocked ? (
                    <button type="button" className={ui.tag} aria-pressed={meshVisible}
                      title={hasMeasuredGeometry ? 'Live landmark mesh overlay' : t('wireframeCaption')}
                      onClick={() => setMeshVisible(value => !value)}>{meshVisible ? 'Hide' : 'Show'} landmark mesh</button>
                  ) : <span className={ui.tag}>Your photo</span>}
                </>
              ) : (
                <>
                  <ShapeIcon strokeWidth={1.15} aria-hidden />
                  <strong>{basic.faceShapeDisplayName || basic.faceShape}</strong>
                  <p>{task.photoExpired ? 'Photo expired. Your report remains unlocked.' : isUnlocked ? 'Photo unavailable.' : 'Photo available after the report is unlocked.'}</p>
                </>
              )}
            </div>
          </section>
          <section className={ui.signals}>
            <h2 className={ui.subheading}>{t('keyFeatures')}</h2>
            <ul>
              {metrics.length === 0 ? summaryFacts.map(fact => (
                <li key={fact.label}><CheckCircle2 /><span><strong>{fact.label}</strong> · {fact.value}</span></li>
              )) : null}
              {(metrics.length > 0 || full?.overview?.strengths?.length ?
                (full?.overview?.strengths ?? basic.keyFeatures ?? []).slice(0,5) :
                (basic.keyFeatures ?? []).slice(4,5)).map(feature => (
                <li key={feature}><CheckCircle2 /> {feature}</li>
              ))}
            </ul>
          </section>
          {!isUnlocked && <p className={ui.detail}>
            {hasMeasuredGeometry && !isAlgorithmOnly && 'Landmark-assisted proportions with AI styling guidance. '}
            Style guidance for frame selection. Not medical or biometric advice.
          </p>}
        </>
      ) : (
      <>
      <div
        id="overview"
        className="scroll-mt-28 flex flex-col gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-start sm:justify-between"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-gray-950 sm:text-xl">
              {isAlgorithmOnly ? labels?.shape : labels?.title}
            </h2>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 sm:px-2.5 sm:py-1 sm:text-xs">
              <Sparkles className="mr-1 h-3.5 w-3.5" />
              {isAlgorithmOnly ? labels?.landmarks : hasMeasuredGeometry ? labels?.measured : labels?.ai}
            </span>
            {task.status === 'completed' && (
              <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700 sm:px-2.5 sm:py-1 sm:text-xs">
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                {t('completed')}
              </span>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-gray-500 sm:text-sm">
            {isAlgorithmOnly ? labels?.offline : (
              <>{hasMeasuredGeometry && labels?.proportions} {labels?.disclaimer}</>
            )}
          </p>
        </div>
      </div>

      {!isUnlocked && (
        <div ref={primaryUnlock} data-testid="face-analysis-primary-unlock">
          <UnlockCreditsBanner
            reportId={task.id}
            reportKind={reportKind}
            onUnlock={onUnlock}
            isLoading={isUnlocking}
            faceShape={basic.faceShape}
            previewBestFrames={previewBestFrames}
          />
        </div>
      )}

      <div id="face-analysis-overview-grid" className="grid gap-3 lg:grid-cols-[minmax(220px,0.9fr)_minmax(0,1.05fr)] xl:grid-cols-[250px_minmax(0,1fr)_270px]">
        <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'overflow-hidden p-3 sm:p-4')}>
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[220px] overflow-hidden rounded-lg bg-gray-100 sm:max-w-[280px] xl:max-w-none">
            {task.userImageUrl ? (
              <>
                <Image
                  src={task.userImageUrl}
                  unoptimized
                  alt={t('yourPhoto')}
                  fill
                  className="object-cover"
                  sizes="320px"
                />
                <FaceLandmarkMeshOverlay
                  imageUrl={task.userImageUrl}
                  className="absolute inset-0 h-full w-full pointer-events-none"
                />
              </>
            ) : (
              <div className="flex h-full items-center justify-center px-4 text-center text-xs text-gray-500">
                {isUnlocked ? labels?.noPhoto : labels?.lockedPhoto}
              </div>
            )}
          </div>
          <p className="mt-2 text-center text-[11px] text-gray-500 sm:text-xs">
            {hasMeasuredGeometry ? labels?.mesh : t('wireframeCaption')}
          </p>
        </div>

        <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-4 sm:p-5')}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">{labels?.shape}</p>
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 sm:h-[52px] sm:w-[52px]">
              <ShapeIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div>
              <h3 className="text-2xl font-bold leading-tight capitalize text-gray-950 sm:text-3xl">
                {labels?.shapes[basic.faceShape.toLowerCase()] || basic.faceShapeDisplayName?.replace(' Face', '') || basic.faceShape}
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {confidencePercent !== null && (
                  <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                    {t('confidence', { percent: confidencePercent })}
                  </span>
                )}
                {hasMeasuredGeometry && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                    {labels?.quality} · {geometry.qualityScore}%
                  </span>
                )}
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-gray-600">
            {full?.overview?.summary || basic.summary}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-gray-100 pt-4">
            {(metrics.length > 0 ? metrics.slice(1, 5).map(metric => ({ ...metric, label: labels?.metrics[metric.id] ?? metric.label })) : fallbackMetricSummary(basic.keyFeatures, labels?.summary)).map((metric) => (
              <div key={metric.label}>
                <p className="text-xs text-gray-500">{metric.label}</p>
                <p className="text-sm font-semibold text-gray-900">{metric.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-4 sm:p-5 lg:col-span-2 xl:col-span-1')}>
          <p className="mb-3 text-sm font-semibold text-gray-900">{t('keyFeatures')}</p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:block xl:space-y-4">
            {(full?.overview?.strengths ?? basic.keyFeatures).slice(0, 5).map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-sm leading-6 text-gray-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      </>
      )}

      {isUnlocked ? (
        <>
          <div id="recommendations" className={studio ? cn(ui.block, 'scroll-mt-28') : 'scroll-mt-28 grid items-start gap-5 xl:grid-cols-2'}>
            <FrameRecommendationPanel
              labels={labels}
              studio={studio}
              title={labels ? t('bestFrames') : 'Frames to Wear'}
              subtitle={labels?.wear ?? 'Best frame shapes that complement your face shape.'}
              badge={labels?.best ?? 'Top picks'}
              badgeClassName="bg-green-50 text-green-700"
              recommendations={recommended}
            />
            <FrameRecommendationPanel
              labels={labels}
              studio={studio}
              title={labels ? t('framesToAvoid') : 'Frames to Avoid'}
              subtitle={labels?.avoid ?? 'Frame shapes that may not flatter your proportions.'}
              badge={labels?.skip ?? 'Avoid'}
              badgeClassName="bg-red-50 text-red-700"
              recommendations={avoid}
              isAvoid
            />
          </div>

          {!task.photoExpired && <TryOnTopPicksPanel key={task.id}
            styles={tryOnStyles}
            locale={locale}
            faceAnalysisTaskId={task.id}
            remainingCredits={remainingCredits}
            note={full?.tryOnGuidance?.note}
            onCreditsChanged={onCreditsChanged}
          />}

          {metrics.length > 0 && (
            <MetricsSection
              labels={labels}
              studio={studio}
              metrics={metrics}
              geometry={geometry}
              imageUrl={task.userImageUrl}
            />
          )}

          <div id="style-guide" className="scroll-mt-28">
            <StyleGuidePanel labels={labels} tips={styleTips} studio={studio} />
          </div>

          <div className={studio ? ui.note : "rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"}>
            <AlertTriangle className="mr-2 inline h-4 w-4 align-text-bottom" />
            {full?.overview?.disclaimer || labels?.disclaimer ||
              'AI-estimated style guidance based on the uploaded photo. Results are not medical or biometric measurements.'}
          </div>
        </>
      ) : showPreview ? (
        <AdvisorPreview
          reportKind={reportKind}
          bestFrames={previewBestFrames}
          framesToAvoid={teaserLabels(teaser?.framesToAvoid, 1)}
        />
      ) : locale === 'en' && isAlgorithmOnly ? null : (
        <LockedPremiumPreview
          description={reportOffer(locale)[reportKind]}
          localized={!!labels}
          bestFrames={teaserLabels(teaser?.bestFrames, 2)}
          framesToAvoid={teaserLabels(teaser?.framesToAvoid, 1)}
        />
      )}

      {studio && !isUnlocked && !showPreview && <ReportBenefits reportKind={reportKind} />}
      {completed && !task.reportUnlocked && (
        <UnlockCreditsBanner reportId={task.id} reportKind={reportKind} placement="bottom"
          faceShape={basic.faceShape} onUnlock={onUnlock} isLoading={isUnlocking} />
      )}
      {visibleStyles.length > 0 && <FrameSearchSuggestions faceShape={basic.faceShape} catalogStyles={visibleStyles} />}

      {isUnlocked && (
        <ContextualExperienceHandoff locale={locale} placement="face-analysis" />
      )}
    </div>
  )
}

function MetricsSection({
  labels,
  studio,
  metrics,
  geometry,
  imageUrl,
}: {
  labels: ReturnType<typeof reportCopy>
  studio: boolean
  metrics: FaceAnalysisMetric[]
  geometry?: FaceGeometryAnalysis
  imageUrl: string
}) {
  const isMeasured = geometry?.status === 'measured'
  const landmarkDetection = useMetricLandmarkDetection(imageUrl, isMeasured && Boolean(imageUrl))

  if (studio) {
    return (
      <section id="face-analysis-details" className={cn(ui.block, 'scroll-mt-28')}>
        <span className="sr-only">{isMeasured ? 'Measured Face Analysis Details' : 'Face Analysis Details'}</span>
        <FaceMeasurements metrics={metrics} landmarkOnly={false}
          renderVisual={metric => <MetricVisual metric={metric} landmarkDetection={landmarkDetection} />} />
        <p className={ui.detail}>{isMeasured
          ? 'On-device landmarks estimate proportions. Angle, lighting and pose can affect the result.'
          : 'These measurements are estimated by AI and may not be 100% accurate.'}</p>
        {isMeasured && geometry.warnings.length > 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{geometry.warnings.join(' ')}</p>
        )}
      </section>
    )
  }

  return (
    <section id="face-analysis-details" className={cn(FACE_ANALYSIS_LAYOUT.card, 'scroll-mt-28 p-4 sm:p-5')}>
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <h3 className="text-sm font-semibold text-gray-950">
            {labels?.analysis}
          </h3>
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
          <Info className="h-3.5 w-3.5" />
          {isMeasured ? labels?.proportions : labels?.ai}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {metrics.map((metric) => (
          <div key={metric.id} className="rounded-lg border border-gray-200 bg-white p-3 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-4">
            <p className="text-xs font-semibold text-gray-950">{labels?.metrics[metric.id] ?? metric.label}</p>
            <MetricVisual metric={metric} landmarkDetection={landmarkDetection} />
            <p className="mt-2 text-xs font-semibold text-blue-700 sm:mt-3 sm:text-sm">{metric.value}</p>
            {metric.id === 'faceShape' ? (
              <p className="mt-1 text-[11px] font-semibold text-green-600 sm:text-xs">{labels?.match} · {metric.score}%</p>
            ) : (
              <p className="mt-1 text-[11px] font-semibold text-gray-950 sm:text-xs">{metric.caption}</p>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-1.5 text-xs text-gray-500">
        <Info className="h-3.5 w-3.5 shrink-0" />
        {isMeasured ? labels?.estimate : labels?.uncertainty}
      </div>
      {isMeasured && geometry.warnings.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
          {geometry.warnings.join(' ')}
        </div>
      )}
    </section>
  )
}

// The old preset resolver defaults to rectangle. Never show that fallback for
// an unrecognized label in the preview or report.
function hasPresetImage(name: string) {
  return /rectangle|rectangular|square|round|brow|clubmaster|geometric|hexagon|wayfarer|oval|cat[- ]?eye|aviator|rimless|oversized|top[- ](accent|heavy)|bottom[- ](weighted|heavy)/i.test(name)
}

function FrameRecommendationPanel({
  labels,
  studio,
  title,
  subtitle,
  badge,
  badgeClassName,
  recommendations,
  isAvoid = false,
}: {
  labels: ReturnType<typeof reportCopy>
  studio: boolean
  title: string
  subtitle: string
  badge: string
  badgeClassName: string
  recommendations: FrameRecommendation[]
  isAvoid?: boolean
}) {
  if (studio) {
    if (!recommendations.length) return null
    return (
      <section className={isAvoid ? ui.avoid : undefined}>
        <h3 className={ui.eyebrow}>{!isAvoid && <>01 / </>}<span>{title}</span></h3>
        {!isAvoid && <p className={ui.heading}>{recommendations.length >= 4 ? 'Four ways' : 'Ways'} to <em>frame your face.</em></p>}
        <div className={isAvoid ? undefined : ui.choices}>
          {recommendations.slice(0, isAvoid ? 3 : 4).map((item, i) => (
            <article key={item.type}>
              <h4>
                {isAvoid && hasPresetImage(item.displayName || item.type) && (
                  <FramePresetThumbnail preset={getTopPickPresetForStyle(item.displayName || item.type)}
                    alt={`${item.displayName} glasses`} isAvoid />
                )}
                {!isAvoid && `${i+1}. `}{item.displayName}
                <span>{item.score}% match</span>
              </h4>
              {!isAvoid && hasPresetImage(item.displayName || item.type) && (
                <FramePresetProductImage preset={getTopPickPresetForStyle(item.displayName || item.type)} alt={`${item.displayName} glasses`} />
              )}
              <p>{item.reason}</p>
              {item.stylingNote && <p className={ui.detail}>{item.stylingNote}</p>}
            </article>
          ))}
        </div>
      </section>
    )
  }

  return (
    <section className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-4 sm:p-5')}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-950">{title}</h3>
          <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
        </div>
        <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', badgeClassName)}>
          {badge}
        </span>
      </div>
      <div className={cn('grid gap-3', isAvoid ? 'sm:grid-cols-1' : 'grid-cols-2 xl:grid-cols-4')}>
        {recommendations.slice(0, isAvoid ? 3 : 4).map((item) => (
          <div
            key={item.type}
            className={cn(
              'rounded-xl border',
              isAvoid
                ? 'border-red-100 bg-red-50/40 p-3 sm:p-4'
                : 'border-gray-200 bg-white p-2.5 transition-shadow hover:shadow-sm sm:p-3'
            )}
          >
            {isAvoid ? (
              <>
                <div className="flex items-center gap-3">
                  <FramePresetThumbnail
                    preset={getTopPickPresetForStyle(item.displayName || item.type)}
                    alt={`${item.displayName} glasses`}
                    isAvoid
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-gray-950">{item.displayName}</p>
                      <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                        {labels?.match} · {item.score}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-gray-600">{item.reason}</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <FramePresetProductImage
                  preset={getTopPickPresetForStyle(item.displayName || item.type)}
                  alt={`${item.displayName} glasses`}
                />
                <div className="mt-3">
                  <p className="text-sm font-semibold text-gray-950">{item.displayName}</p>
                  <p className="mt-1 text-xs font-semibold text-green-600">{labels?.match} · {item.score}%</p>
                  <p className="mt-1.5 text-xs leading-5 text-gray-600">{item.reason}</p>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function StyleGuidePanel({ tips, studio, labels }: { tips: StyleTip[]; studio: boolean; labels: ReturnType<typeof reportCopy> }) {
  if (studio) {
    if (!tips.length) return null
    return (
      <section className={ui.block}>
        <p className={ui.eyebrow}>03 / <span>Personal Style Guide</span></p>
        <h3 className={ui.heading}>Take this <em>shopping.</em></h3>
        <div className={ui.tips}>
          {tips.map(tip => (
            <article key={tip.title}>
              <h4 className="font-bold">{tip.title}</h4>
              <p className={ui.detail}>{tip.body}</p>
            </article>
          ))}
        </div>
      </section>
    )
  }

  return (
    <section className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-4 sm:p-5')}>
      <h3 className="text-base font-semibold text-gray-950">{labels?.guide}</h3>
      <p className="mt-1 text-sm text-gray-500">{labels?.wear}</p>
      <div className="mt-4 grid gap-3">
        {tips.map((tip) => (
          <div key={tip.title} className="rounded-xl border border-blue-100 bg-blue-50/40 p-3 sm:p-4">
            <div className="flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 shadow-sm">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-950">{tip.title}</p>
                <p className="mt-1 text-sm leading-6 text-gray-600">{tip.body}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function TryOnTopPicksPanel({
  styles,
  locale,
  faceAnalysisTaskId,
  remainingCredits,
  note,
  onCreditsChanged,
}: {
  styles: string[]
  locale: string
  faceAnalysisTaskId: string
  remainingCredits: number
  note?: string
  onCreditsChanged?: () => void | Promise<unknown>
}) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRecovering, setIsRecovering] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [batchResult, setBatchResult] = useState<TopPicksBatchResult | null>(null)
  const requestInFlightRef = useRef(false)
  const batchStartedAtRef = useRef<number | null>(null)
  const trackedTerminalBatchRef = useRef<string | null>(null)
  const syncedTerminalBatchRef = useRef<string | null>(null)
  const generatedTasks = batchResult?.tasks ?? []
  // Recovery must keep the original batch order, including any missing slots.
  const presetIds = generatedTasks.length
    ? generatedTasks.map(task => task.preset.id)
    : getPresetIdsForStyles(styles)
  const directionPresets = presetIds
    .map(getTopPickPresetById)
    .filter((preset): preset is GlassesPreset => Boolean(preset))
  const completedCount = generatedTasks.filter((task) => task.status === 'completed').length
  const failedCount = generatedTasks.filter((task) => task.status === 'failed').length
  const processingCount = generatedTasks.filter((task) => task.status === 'processing').length
  const expectedCount = presetIds.length
  const incompleteCount = Math.max(expectedCount - completedCount, failedCount)
  const isComplete = expectedCount > 0 && generatedTasks.length === expectedCount
    && completedCount === expectedCount
    && generatedTasks.every((task) => Boolean(task.resultImageUrl))
  const isProcessing = processingCount > 0
  const isPartial = generatedTasks.length > 0 && !isProcessing && !isComplete
  const requiredCredits = isPartial ? incompleteCount : expectedCount
  const hasCredits = remainingCredits >= requiredCredits
  const processingTaskKey = generatedTasks
    .filter((task) => task.status === 'processing' && !task.taskId.startsWith('missing-'))
    .map((task) => task.taskId)
    .join(',')

  useEffect(() => {
    let cancelled = false

    const recoverBatch = async () => {
      try {
        const response = await fetch(
          `/api/face-analysis/top-picks-try-on?faceAnalysisTaskId=${encodeURIComponent(faceAnalysisTaskId)}`,
        )
        const payload = await response.json()
        if (!cancelled && response.ok && payload.success) {
          setBatchResult(payload.data ?? null)
        }
      } catch {
        // Recovery is intentionally non-blocking. The server still protects a
        // later generate request from creating a duplicate batch.
      } finally {
        if (!cancelled) setIsRecovering(false)
      }
    }

    void recoverBatch()

    return () => {
      cancelled = true
    }
  }, [faceAnalysisTaskId])

  useEffect(() => {
    if (!processingTaskKey) return

    let cancelled = false
    let pollInFlight = false
    let timeoutId: number | undefined
    const taskIds = processingTaskKey.split(',')

    const pollProcessingTasks = async () => {
      if (cancelled || pollInFlight) return
      pollInFlight = true

      try {
        const updates = await Promise.all(
          taskIds.map(async (taskId) => {
            try {
              const response = await fetch('/api/try-on/poll', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ taskId }),
              })
              const payload = await response.json()
              if (!response.ok || !payload.success) return null

              const status = String(payload.data?.status || '').toLowerCase()
              if (!['completed', 'failed', 'processing', 'pending'].includes(status)) return null

              return {
                taskId,
                status: status === 'pending' ? 'processing' : status,
                resultImageUrl: payload.data?.resultImageUrl ?? null,
                errorMessage: payload.data?.error ?? null,
              }
            } catch {
              return null
            }
          })
        )

        if (cancelled) return

        const validUpdates = updates.filter(Boolean) as Array<{
          taskId: string
          status: TopPicksBatchResult['tasks'][number]['status']
          resultImageUrl?: string | null
          errorMessage?: string | null
        }>

        if (validUpdates.length === 0) return

        setBatchResult((current) => {
          if (!current) return current
          return {
            ...current,
            tasks: current.tasks.map((task) => {
              const update = validUpdates.find((item) => item.taskId === task.taskId)
              if (!update) return task
              return {
                ...task,
                ...update,
                resultImageUrl: update.resultImageUrl ?? task.resultImageUrl ?? null,
                errorMessage: update.errorMessage ?? task.errorMessage ?? null,
              }
            }),
          }
        })
      } finally {
        pollInFlight = false
        if (!cancelled) {
          timeoutId = window.setTimeout(pollProcessingTasks, 7000)
        }
      }
    }

    void pollProcessingTasks()

    return () => {
      cancelled = true
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId)
      }
    }
  }, [processingTaskKey])

  useEffect(() => {
    if (!batchResult || isProcessing || isSubmitting) return

    if (syncedTerminalBatchRef.current !== batchResult.batchId) {
      syncedTerminalBatchRef.current = batchResult.batchId
      void onCreditsChanged?.()
    }

    if (
      batchStartedAtRef.current !== null
      && trackedTerminalBatchRef.current !== batchResult.batchId
    ) {
      trackedTerminalBatchRef.current = batchResult.batchId
      analytics.trackFaceAnalysisTopPicksComplete({
        faceAnalysisTaskId,
        batchId: batchResult.batchId,
        completedCount,
        failedCount,
        processingTimeMs: Date.now() - batchStartedAtRef.current,
      })
      batchStartedAtRef.current = null
    }
  }, [
    batchResult,
    completedCount,
    faceAnalysisTaskId,
    failedCount,
    isProcessing,
    isSubmitting,
    onCreditsChanged,
  ])

  const submitTopPicks = async (mode: 'generate' | 'complete') => {
    if (requestInFlightRef.current) return
    requestInFlightRef.current = true
    setIsSubmitting(true)
    setError(null)
    batchStartedAtRef.current = Date.now()
    analytics.trackFaceAnalysisTopPicksStart(faceAnalysisTaskId, presetIds.length, requiredCredits, mode)

    try {
      const response = await fetch('/api/face-analysis/top-picks-try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ faceAnalysisTaskId, framePresetIds: presetIds, mode }),
      })
      const payload = await response.json()

      if (!response.ok || !payload.success) {
        throw new Error(payload.error || 'Failed to generate top picks try-on.')
      }

      setBatchResult(payload.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate top picks try-on.')
      batchStartedAtRef.current = null
    } finally {
      requestInFlightRef.current = false
      setIsSubmitting(false)
    }
  }

  const labels = reportCopy(locale)
  const t = useTranslations('faceAnalysis')
  if (!generatedTasks.length && presetIds.length !== 4) return null
  const heading = labels ? (isComplete ? labels.compare : isPartial ? labels.complete : labels.tryOn) : isComplete
    ? 'Compare your top picks'
    : isPartial
      ? 'Complete your top picks'
      : 'Try On Your Top Picks'
  const supportingCopy = labels
    ? (isComplete ? labels.compareHint : isPartial ? `${completedCount} / ${expectedCount} · ${labels.complete}` : note || labels.tryHint)
    : isComplete
    ? 'Your recommended directions are ready side by side. Compare shape, visual weight, and overall balance.'
    : isPartial
      ? `${completedCount} of ${expectedCount} looks are ready. Retry only the missing directions to complete your comparison.`
      : note || 'See your four recommended frame directions on the photo you already uploaded.'
  const resultStatusCopy = labels
    ? `${completedCount}/${expectedCount} · ${t('result.completed')}${isProcessing ? ' · ' + processingCount + ' ' + t('analyze.analyzing') : isPartial ? ' · ' + incompleteCount + ' ' + t('failed.retry') : ''}`
    : isProcessing
    ? `${completedCount}/${expectedCount} ready · ${processingCount} generating`
    : isPartial
      ? `${completedCount}/${expectedCount} ready · ${incompleteCount} ${incompleteCount === 1 ? 'needs' : 'need'} retry`
      : `${completedCount}/${expectedCount} ready`

  return (
    <section className={locale === 'en' ? cn(ui.block, ui.picks) : cn(
      FACE_ANALYSIS_LAYOUT.card,
      'scroll-mt-28 p-5',
      isComplete && 'border-blue-200 bg-blue-50/30',
    )}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className={locale === 'en' ? ui.eyebrow : 'text-base font-semibold text-gray-950'}>{heading}</h3>
            {isComplete && (
              <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
                4 ready
              </span>
            )}
          </div>
          {locale === 'en' && !isComplete && !isPartial && <p className={ui.heading}>See all four <em>on you.</em></p>}
          <p className={locale === 'en' ? 'mt-2 text-blue-100' : 'mt-1 max-w-2xl text-sm leading-6 text-gray-500'}>{supportingCopy}</p>
        </div>
        {!isComplete && !isRecovering && generatedTasks.length === 0 && (
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
            {labels ? t('analyze.creditNote', { count: expectedCount }) : `Uses ${expectedCount} credits`}
          </span>
        )}
      </div>

      {generatedTasks.length === 0 && locale === 'en' && (
        <div className={ui.directions}>
          {directionPresets.map(preset => (
            <figure key={preset.id}>
              <FramePresetThumbnail preset={preset} alt={`${preset.style} glasses`} />
              <figcaption>{preset.style}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {generatedTasks.length === 0 && locale !== 'en' && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {directionPresets.map((preset) => (
            <div key={preset.id} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <FramePresetThumbnail preset={preset} alt={`${preset.style} glasses`} />
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                  {labels?.guide ?? 'Direction'}
                </span>
              </div>
              <p className="text-sm font-semibold text-gray-950">{preset.style}</p>
            </div>
          ))}
        </div>
      )}

      {generatedTasks.length > 0 && (
        <div className="mt-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-gray-950">
              {labels ? labels.recommendations : isComplete ? 'Your four looks' : 'Preparing your four looks'}
            </p>
            <span className={cn(
              'rounded-full px-2 py-0.5 text-xs font-semibold',
              isPartial ? 'bg-amber-100 text-amber-800' : 'bg-blue-50 text-blue-700',
            )}>
              {resultStatusCopy}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {generatedTasks.map((task) => (
              <div key={task.taskId} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                <div className="relative aspect-[4/5] bg-gray-50">
                  {task.resultImageUrl ? (
                    <Image
                      src={task.resultImageUrl}
                      unoptimized
                      alt={`${task.preset.name} try-on result`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 45vw, 240px"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-gray-500">
                      {task.status === 'failed' ? (
                        <AlertTriangle className="mb-2 h-5 w-5 text-amber-600" />
                      ) : (
                        <Loader2 className="mb-2 h-5 w-5 animate-spin text-blue-600" />
                      )}
                      {labels ? t(task.status === 'failed' ? 'failed.retry' : 'analyze.analyzing') : task.status === 'failed' ? 'Needs another try' : 'Generating…'}
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="text-sm font-semibold text-gray-950">{task.preset.name}</p>
                  <p className={cn(
                    'mt-1 text-xs font-medium capitalize',
                    task.status === 'completed'
                      ? 'text-green-700'
                      : task.status === 'processing'
                        ? 'text-blue-700'
                        : 'text-red-600'
                  )}>
                    {labels ? t(task.status === 'completed' ? 'result.completed' : task.status === 'failed' ? 'failed.retry' : 'analyze.analyzing') : task.status === 'completed' ? 'Ready' : task.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm leading-6 text-red-700">
          {error}
        </div>
      )}

      {isComplete ? (
        <Link
          href={`/${locale}/style-explorer?source=face-analysis&taskId=${encodeURIComponent(faceAnalysisTaskId)}`}
          onClick={() => analytics.trackFaceAnalysisExploreMoreStyles(faceAnalysisTaskId, batchResult?.batchId)}
          className="mt-5 inline-flex items-center text-sm font-semibold text-blue-700 transition-colors hover:text-blue-900"
        >
          {labels?.explore ?? 'Explore more styles'} →
        </Link>
      ) : isRecovering || isSubmitting || isProcessing ? (
        <button
          type="button"
          disabled
          className="mt-5 inline-flex w-full cursor-not-allowed items-center justify-center rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white opacity-75"
        >
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {labels ? (isRecovering ? labels.restoring : t('analyze.analyzing')) : isRecovering ? 'Restoring your top picks…' : 'Generating your top picks…'}
        </button>
      ) : hasCredits ? (
        <button
          type="button"
          onClick={() => void submitTopPicks(isPartial ? 'complete' : 'generate')}
          className="mt-5 inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          <Glasses className="mr-2 h-4 w-4" />
          {labels ? (isPartial ? labels.complete : labels.tryOn) : isPartial ? 'Complete your top picks' : 'Try top picks on your photo'}
        </button>
      ) : (
        <div className="mt-5">
          <Link
            href={`/${locale}/pricing?source=face-analysis-top-picks`}
            onClick={() => analytics.trackFaceAnalysisTopPicksPricingClick(
              faceAnalysisTaskId,
              requiredCredits,
              isPartial ? 'complete' : 'generate',
            )}
            className="inline-flex w-full items-center justify-center rounded-lg border border-amber-200 bg-white px-4 py-3 text-sm font-semibold text-amber-800 transition-colors hover:bg-amber-50"
          >
            <Glasses className="mr-2 h-4 w-4" />
            {labels ? t('footer.getCredits') : isPartial ? 'Complete my top picks' : 'Continue with my top picks'}
          </Link>
          <p className="mt-2 text-center text-xs leading-5 text-gray-500">
            {labels ? `${isPartial ? labels.complete : labels.tryHint} · ${labels.credits} · ${requiredCredits}` : isPartial
              ? `Finish the missing directions to complete your comparison · requires ${requiredCredits} ${requiredCredits === 1 ? 'credit' : 'credits'}.`
              : `Generate all four recommended looks, then compare them side by side · requires ${requiredCredits} credits.`}
          </p>
        </div>
      )}
    </section>
  )
}

interface TopPicksBatchResult {
  batchId: string
  requiredCredits: number
  creditsUsed: number
  remainingCredits?: number
  recovered?: boolean
  tasks: Array<{
    taskId: string
    status: 'completed' | 'failed' | 'processing'
    resultImageUrl?: string | null
    errorMessage?: string | null
    preset: {
      id: string
      name: string
      style: string
    }
  }>
}

function getPresetIdsForStyles(styles: string[]) {
  // The existing endpoint settles four directions. Never silently pad an
  // incomplete or unrecognised legacy list with unrelated paid previews.
  return Array.from(new Set(styles.slice(0, 4).filter(hasPresetImage)
    .map(style => getTopPickPresetForStyle(style).id)))
}

function FramePresetThumbnail({
  preset,
  alt,
  isAvoid = false,
}: {
  preset: GlassesPreset
  alt: string
  isAvoid?: boolean
}) {
  return (
    <div className={cn(
      'relative h-10 w-20 shrink-0 overflow-hidden rounded-lg border bg-white sm:h-12 sm:w-24',
      isAvoid ? 'border-red-100' : 'border-gray-100'
    )}>
      <Image
        src={`/${preset.assetPath}`}
        alt={alt}
        fill
        className="object-contain p-1.5"
        sizes="96px"
      />
    </div>
  )
}

function FramePresetProductImage({
  preset,
  alt,
}: {
  preset: GlassesPreset
  alt: string
}) {
  return (
    <div className="relative h-[62px] w-full overflow-hidden rounded-lg bg-white sm:h-[92px]">
      <Image
        src={`/${preset.assetPath}`}
        alt={alt}
        fill
        className="object-contain p-2"
        sizes="(max-width: 768px) 42vw, 180px"
      />
    </div>
  )
}

function teaserLabels(values: string[] | undefined, limit: number) {
  if (!Array.isArray(values)) return []
  return values
    .filter((value) => typeof value === 'string')
    .map((value) => value.trim())
    .filter((value) => value.length > 0 && value.length <= 48)
    .slice(0, limit)
}

function AdvisorPreview({
  reportKind,
  bestFrames,
  framesToAvoid,
}: {
  reportKind: ReportKind
  bestFrames: string[]
  framesToAvoid: string[]
}) {
  return (
    <section
      data-testid="advisor-trustworthy-preview"
      className={cn(ui.block, ui.preview)}
    >
      <div>
        <div>
          <p className={ui.eyebrow}>Frame preview</p>
          <h3>Unlock your complete report</h3>
          <p className="mt-1 text-sm leading-6 text-gray-600">
            {reportOffer('en')[reportKind]}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-3.5">
          <p className="text-sm font-semibold text-gray-950">Preview: best frame directions</p>
          <p className="mt-2 break-words text-sm leading-6 text-gray-700">
            {bestFrames.length > 0 ? bestFrames.join(' · ') : 'No individual frame preview is available yet.'}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-3.5">
          <p className="text-sm font-semibold text-gray-950">Preview: styles to avoid</p>
          <p className="mt-2 break-words text-sm leading-6 text-gray-700">
            {framesToAvoid.length > 0 ? framesToAvoid.join(' · ') : 'Detailed avoid-first advice is in the full report.'}
          </p>
        </div>
      </div>

      <ReportBenefits reportKind={reportKind} />
    </section>
  )
}

function LockedPremiumPreview({
  description,
  localized,
  bestFrames,
  framesToAvoid,
}: {
  description: string
  localized: boolean
  bestFrames: string[]
  framesToAvoid: string[]
}) {
  const t = useTranslations('faceAnalysis.result')
  return (
    <div className="space-y-5">
      <section className={cn(FACE_ANALYSIS_LAYOUT.card, 'relative overflow-hidden p-5')}>
        <div aria-hidden={localized || undefined} className="grid gap-5 md:grid-cols-3">
          <PremiumPreviewCard title="Face metrics" lines={['Face length', 'Face width', 'Jawline', 'Symmetry']} />
          <PremiumPreviewCard title="Best frames" lines={bestFrames} />
          <PremiumPreviewCard title="Style guide" lines={['Personalized frame notes', 'Fit and sizing tips', 'Try-on guidance']} />
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 p-6 text-center backdrop-blur-[2px]">
          <Lock className="mb-3 h-9 w-9 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-950">{localized ? t('lockedTitle') : 'Unlock your complete report'}</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-gray-600">
            {description}
          </p>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-5')}>
          <p className="mb-3 text-sm font-semibold text-gray-900">{localized ? t('bestFrames') : 'Preview: best frame directions'}</p>
          <p className="text-sm leading-6 text-gray-600">{bestFrames.join(' · ')}</p>
        </div>
        <div className={cn(FACE_ANALYSIS_LAYOUT.card, 'p-5')}>
          <p className="mb-3 text-sm font-semibold text-gray-900">{localized ? t('framesToAvoid') : 'Preview: styles to avoid'}</p>
          <p className="text-sm leading-6 text-gray-600">{framesToAvoid.join(' · ')}</p>
        </div>
      </div>

    </div>
  )
}

function PremiumPreviewCard({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 blur-sm">
      <p className="mb-3 text-sm font-semibold text-gray-950">{title}</p>
      <div className="space-y-2">
        {lines.map((line) => (
          <div key={line} className="flex items-center gap-2 text-sm text-gray-600">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            {line}
          </div>
        ))}
      </div>
    </div>
  )
}

function useMetricLandmarkDetection(imageUrl: string, enabled: boolean) {
  const [detection, setDetection] = useState<FaceLandmarkDetectionResult | null>(null)

  useEffect(() => {
    if (!enabled) {
      setDetection(null)
      return
    }

    let cancelled = false
    const image = new window.Image()
    if (isCrossOriginUrl(imageUrl)) {
      image.crossOrigin = 'anonymous'
    }
    image.decoding = 'async'
    image.src = imageUrl

    async function detect() {
      try {
        await image.decode()
        if (cancelled) return
        const result = await detectFaceLandmarksFromImage(image)
        if (!cancelled) setDetection(result)
      } catch {
        if (!cancelled) setDetection(null)
      }
    }

    void detect()

    return () => {
      cancelled = true
    }
  }, [enabled, imageUrl])

  return detection
}

function isCrossOriginUrl(url: string) {
  if (typeof window === 'undefined') return false
  try {
    return new URL(url, window.location.href).origin !== window.location.origin
  } catch {
    return false
  }
}

function MetricVisual({
  metric,
  landmarkDetection,
}: {
  metric: FaceAnalysisMetric
  landmarkDetection: FaceLandmarkDetectionResult | null
}) {
  if (landmarkDetection?.landmarks.length) {
    return <LandmarkMetricVisual metric={metric} landmarks={landmarkDetection.landmarks} />
  }

  return <FallbackMetricVisual metric={metric} />
}

const FACE_OVAL_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109, 10,
]

const JAWLINE_INDICES = [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397]
const LEFT_EYE_INDICES = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7, 33]
const RIGHT_EYE_INDICES = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249, 263]
const LEFT_BROW_INDICES = [70, 63, 105, 66, 107]
const RIGHT_BROW_INDICES = [336, 296, 334, 293, 300]
const NOSE_BRIDGE_INDICES = [168, 6, 197, 195, 5, 4, 1]
const NOSE_BASE_INDICES = [98, 97, 2, 326, 327]
const UPPER_LIP_INDICES = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291]
const LOWER_LIP_INDICES = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291]

function LandmarkMetricVisual({
  metric,
  landmarks,
}: {
  metric: FaceAnalysisMetric
  landmarks: FaceLandmarkPoint[]
}) {
  const mapPoint = createLandmarkMiniMapper(landmarks)
  const outlinePath = buildPath(FACE_OVAL_INDICES, landmarks, mapPoint)
  const jawPath = buildPath(JAWLINE_INDICES, landmarks, mapPoint)
  const top = landmarks[10]
  const chin = landmarks[152]
  const leftFace = landmarks[234]
  const rightFace = landmarks[454]
  const leftCheek = landmarks[123]
  const rightCheek = landmarks[352]
  const noseBridge = landmarks[168]
  const eyeLeft = landmarks[33]
  const eyeRight = landmarks[263]

  return (
    <div className="relative mx-auto mt-2 h-[74px] w-[74px] sm:mt-3 sm:h-[108px] sm:w-[108px]">
      <svg viewBox="0 0 120 120" className="h-full w-full" fill="none" aria-hidden>
        <LandmarkSketch landmarks={landmarks} mapPoint={mapPoint} outlinePath={outlinePath} />
        {eyeLeft && eyeRight && (
          <line
            {...lineProps(mapPoint(eyeLeft), mapPoint(eyeRight))}
            stroke="#94A3B8"
            strokeWidth="1"
            opacity="0.24"
            strokeDasharray="2.5 5"
          />
        )}

        {metric.id === 'faceShape' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d={outlinePath} stroke="rgba(37,99,235,0.18)" strokeWidth="7" />
            <path d={outlinePath} stroke="#2563EB" strokeWidth="3" />
          </g>
        )}

        {metric.id === 'faceLength' && top && chin && (
          <g strokeLinecap="round">
            <line {...lineProps(mapPoint(top), mapPoint(chin))} stroke="rgba(37,99,235,0.18)" strokeWidth="7" />
            <line {...lineProps(mapPoint(top), mapPoint(chin))} stroke="#2563EB" strokeWidth="2.8" />
            <MetricPoint point={mapPoint(top)} />
            <MetricPoint point={mapPoint(chin)} />
          </g>
        )}

        {metric.id === 'faceWidth' && leftFace && rightFace && (
          <g strokeLinecap="round">
            <line {...lineProps(mapPoint(leftFace), mapPoint(rightFace))} stroke="rgba(37,99,235,0.18)" strokeWidth="7" />
            <line
              {...lineProps(mapPoint(leftFace), mapPoint(rightFace))}
              stroke="#2563EB"
              strokeWidth="2.5"
              strokeDasharray="3 4.5"
            />
            <MetricPoint point={mapPoint(leftFace)} fill="#60A5FA" />
            <MetricPoint point={mapPoint(rightFace)} fill="#60A5FA" />
          </g>
        )}

        {metric.id === 'jawline' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d={jawPath} stroke="rgba(37,99,235,0.18)" strokeWidth="8" />
            <path d={jawPath} stroke="#2563EB" strokeWidth="4" />
          </g>
        )}

        {metric.id === 'cheekbones' && leftCheek && rightCheek && (
          <g>
            <line
              {...lineProps(mapPoint(leftCheek), mapPoint(rightCheek))}
              stroke="#2563EB"
              strokeWidth="1.8"
              strokeDasharray="3 5"
              opacity="0.6"
            />
            <MetricCheek point={mapPoint(leftCheek)} />
            <MetricCheek point={mapPoint(rightCheek)} />
          </g>
        )}

        {metric.id === 'symmetry' && top && chin && noseBridge && (
          <g strokeLinecap="round">
            <line
              x1={mapPoint(noseBridge).x}
              y1={mapPoint(top).y}
              x2={mapPoint(noseBridge).x}
              y2={mapPoint(chin).y}
              stroke="rgba(37,99,235,0.18)"
              strokeWidth="7"
            />
            <line
              x1={mapPoint(noseBridge).x}
              y1={mapPoint(top).y}
              x2={mapPoint(noseBridge).x}
              y2={mapPoint(chin).y}
              stroke="#2563EB"
              strokeWidth="3"
            />
          </g>
        )}
      </svg>
    </div>
  )
}

function LandmarkSketch({
  landmarks,
  mapPoint,
  outlinePath,
}: {
  landmarks: FaceLandmarkPoint[]
  mapPoint: (point: FaceLandmarkPoint) => { x: number; y: number }
  outlinePath: string
}) {
  const sketchPaths = [
    { d: outlinePath, width: 1.25, opacity: 0.34 },
    { d: buildPath(LEFT_EYE_INDICES, landmarks, mapPoint), width: 1, opacity: 0.3 },
    { d: buildPath(RIGHT_EYE_INDICES, landmarks, mapPoint), width: 1, opacity: 0.3 },
    { d: buildPath(LEFT_BROW_INDICES, landmarks, mapPoint), width: 1, opacity: 0.24 },
    { d: buildPath(RIGHT_BROW_INDICES, landmarks, mapPoint), width: 1, opacity: 0.24 },
    { d: buildPath(NOSE_BRIDGE_INDICES, landmarks, mapPoint), width: 1, opacity: 0.25 },
    { d: buildPath(NOSE_BASE_INDICES, landmarks, mapPoint), width: 1, opacity: 0.22 },
    { d: buildPath(UPPER_LIP_INDICES, landmarks, mapPoint), width: 1, opacity: 0.27 },
    { d: buildPath(LOWER_LIP_INDICES, landmarks, mapPoint), width: 1, opacity: 0.23 },
  ]

  return (
    <g stroke="#64748B" strokeLinecap="round" strokeLinejoin="round">
      {sketchPaths.map((path, index) => (
        path.d ? (
          <path
            key={index}
            d={path.d}
            strokeWidth={path.width}
            opacity={path.opacity}
          />
        ) : null
      ))}
    </g>
  )
}

function MetricPoint({
  point,
  fill = '#2563EB',
}: {
  point: { x: number; y: number }
  fill?: string
}) {
  return <circle cx={point.x} cy={point.y} r="3" fill={fill} stroke="white" strokeWidth="1.2" />
}

function MetricCheek({ point }: { point: { x: number; y: number } }) {
  return (
    <>
      <ellipse cx={point.x} cy={point.y} rx="9.5" ry="11.5" fill="rgba(37,99,235,0.14)" />
      <ellipse cx={point.x} cy={point.y} rx="7.5" ry="9.8" fill="#60A5FA" opacity="0.86" />
    </>
  )
}

function createLandmarkMiniMapper(landmarks: FaceLandmarkPoint[]) {
  const facePoints = FACE_OVAL_INDICES
    .map((index) => landmarks[index])
    .filter((point): point is FaceLandmarkPoint => Boolean(point))
  const xs = facePoints.map((point) => point.x)
  const ys = facePoints.map((point) => point.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const width = Math.max(maxX - minX, 0.001)
  const height = Math.max(maxY - minY, 0.001)
  const scale = 82 / Math.max(width, height)
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2

  return (point: FaceLandmarkPoint) => ({
    x: 60 + (point.x - centerX) * scale,
    y: 60 + (point.y - centerY) * scale,
  })
}

function buildPath(
  indices: number[],
  landmarks: FaceLandmarkPoint[],
  mapPoint: (point: FaceLandmarkPoint) => { x: number; y: number }
) {
  const points = indices
    .map((index) => landmarks[index])
    .filter((point): point is FaceLandmarkPoint => Boolean(point))
    .map(mapPoint)

  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${roundSvg(point.x)} ${roundSvg(point.y)}`)
    .join(' ')
}

function lineProps(start: { x: number; y: number }, end: { x: number; y: number }) {
  return {
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
  }
}

function roundSvg(value: number) {
  return Math.round(value * 10) / 10
}

function FallbackMetricVisual({ metric }: { metric: FaceAnalysisMetric }) {
  const shapePath = metric.id === 'faceShape' ? getFaceShapeMetricPath(metric.value) : null

  return (
    <div className="relative mx-auto mt-2 h-[74px] w-[74px] sm:mt-3 sm:h-[108px] sm:w-[108px]">
      <Image
        src="/assets/face-analysis/neutral-face-wireframe.png"
        alt="Neutral face analysis wireframe"
        fill
        className="object-contain opacity-90"
        sizes="108px"
      />
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full" fill="none" aria-hidden>
        {shapePath && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d={shapePath} stroke="rgba(37,99,235,0.18)" strokeWidth="7" />
            <path d={shapePath} stroke="#2563EB" strokeWidth="3.2" />
            <path d="M38 31c6.8-8.2 15.4-11.6 22-11.6s15.2 3.4 22 11.6" stroke="#60A5FA" strokeWidth="1.6" opacity="0.9" />
          </g>
        )}
        {metric.id === 'faceLength' && (
          <g strokeLinecap="round">
            <line x1="60" y1="18" x2="60" y2="104" stroke="rgba(37,99,235,0.18)" strokeWidth="7" />
            <line x1="60" y1="18" x2="60" y2="104" stroke="#2563EB" strokeWidth="2.8" />
            <line x1="41" y1="20" x2="60" y2="20" stroke="#60A5FA" strokeDasharray="3 5" strokeWidth="2" />
            <line x1="41" y1="102" x2="60" y2="102" stroke="#60A5FA" strokeDasharray="3 5" strokeWidth="2" />
            <circle cx="60" cy="20" r="3" fill="#2563EB" stroke="white" strokeWidth="1.2" />
            <circle cx="60" cy="102" r="3" fill="#2563EB" stroke="white" strokeWidth="1.2" />
          </g>
        )}
        {metric.id === 'faceWidth' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <line x1="30" y1="58" x2="90" y2="58" stroke="rgba(37,99,235,0.18)" strokeWidth="7" />
            <line x1="30" y1="58" x2="90" y2="58" stroke="#2563EB" strokeDasharray="3 4.5" strokeWidth="2.5" />
            <circle cx="32" cy="58" r="4.5" fill="#60A5FA" stroke="white" strokeWidth="1.2" />
            <circle cx="88" cy="58" r="4.5" fill="#60A5FA" stroke="white" strokeWidth="1.2" />
          </g>
        )}
        {metric.id === 'jawline' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M36.5 69c3 16.5 14 29 23.5 31.5C69.5 98 80.5 85.5 83.5 69" stroke="rgba(37,99,235,0.18)" strokeWidth="8" />
            <path d="M37 69c2.8 16 13.5 28.5 23 31 9.5-2.5 20.2-15 23-31" stroke="#2563EB" strokeWidth="4.2" />
            <path d="M47 86c8 6.6 18 6.6 26 0" stroke="#60A5FA" strokeWidth="2" />
          </g>
        )}
        {metric.id === 'cheekbones' && (
          <g>
            <ellipse cx="36" cy="61" rx="9.5" ry="11.5" fill="rgba(37,99,235,0.14)" />
            <ellipse cx="84" cy="61" rx="9.5" ry="11.5" fill="rgba(37,99,235,0.14)" />
            <ellipse cx="36" cy="61" rx="7.5" ry="9.8" fill="#60A5FA" opacity="0.86" />
            <ellipse cx="84" cy="61" rx="7.5" ry="9.8" fill="#60A5FA" opacity="0.86" />
            <path d="M45 58c9 3.5 21 3.5 30 0" stroke="#2563EB" strokeDasharray="3 5" strokeWidth="1.7" strokeLinecap="round" opacity="0.65" />
          </g>
        )}
        {metric.id === 'symmetry' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <line x1="60" y1="17" x2="60" y2="104" stroke="rgba(37,99,235,0.18)" strokeWidth="7" />
            <line x1="60" y1="17" x2="60" y2="104" stroke="#2563EB" strokeWidth="3" />
            <path d="M60 19c13 3.5 24 18 24 39 0 23-9.5 38-24 44" stroke="#60A5FA" strokeWidth="2.1" />
            <path d="M60 19c-13 3.5-24 18-24 39 0 23 9.5 38 24 44" stroke="#60A5FA" strokeWidth="1.4" opacity="0.35" />
          </g>
        )}
      </svg>
    </div>
  )
}

function getFaceShapeMetricPath(value: string) {
  const shape = value.toLowerCase()
  if (shape.includes('round')) {
    return 'M60 18c19.5 0 33 14.8 34 36.5 1 23.5-12.5 41-26.5 49-3.2 1.8-5.8 2.7-7.5 2.7s-4.3-.9-7.5-2.7C38.5 95.5 25 78 26 54.5 27 32.8 40.5 18 60 18Z'
  }
  if (shape.includes('square')) {
    return 'M60 14c18.5 0 31 13.5 31.5 35.5.5 23.5-9 44.5-24.5 53.5-3 1.8-5.4 2.7-7 2.7s-4-.9-7-2.7C37.5 94 28 73 28.5 49.5 29 27.5 41.5 14 60 14Z'
  }
  if (shape.includes('heart')) {
    return 'M60 15c18.5 0 32 12.5 33 33 1.2 25.5-13.5 45-26 55.5-3 2.5-5.4 3.7-7 3.7s-4-1.2-7-3.7C40.5 93 25.8 73.5 27 48 28 27.5 41.5 15 60 15Z'
  }
  if (shape.includes('diamond')) {
    return 'M60 15c16 0 26 13 31 34 2 8.5-1 22-8 34-5.8 10-15.5 21.5-23 24-7.5-2.5-17.2-14-23-24-7-12-10-25.5-8-34 5-21 15-34 31-34Z'
  }
  if (shape.includes('oblong')) {
    return 'M60 10c17 0 28 14.5 29 38 1.2 30.5-9.8 49-22 58.5-3 2.3-5.4 3.5-7 3.5s-4-1.2-7-3.5C40.8 97 29.8 78.5 31 48c1-23.5 12-38 29-38Z'
  }
  if (shape.includes('triangle')) {
    return 'M60 17c17 0 27.5 12.5 29 31.5 1.8 24.5-7.8 44-22 54-3 2.1-5.4 3.2-7 3.2s-4-1.1-7-3.2c-14.2-10-23.8-29.5-22-54C32.5 29.5 43 17 60 17Z'
  }
  return 'M60 13c18 0 30 14 31 36 1 26-10 45-24 56-3 2.5-5.5 3.5-7 3.5s-4-1-7-3.5C39 94 28 75 29 49c1-22 13-36 31-36Z'
}

function fallbackMetricSummary(features: string[], names?: string[]) {
  return features.slice(0, 4).map((feature, index) => ({
    label: names?.[index] ?? ['Structure', 'Balance', 'Frame Fit', 'Style'][index] ?? 'Feature',
    value: feature,
  }))
}
