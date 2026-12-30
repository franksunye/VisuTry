'use client'

import { isValidLocale } from '@/i18n'
import { detectorLabels, describeMetric, describeSignal, describeWarning, type DetectorLabels } from './detectorLabels'
import { FaceMeasurements } from '../face-analysis/FaceMeasurements'
import ui from '../face-analysis/FaceStudio.module.css'
import { ScanFace } from 'lucide-react'
import Image from 'next/image'
import Link from '@/components/layout/PublicLink'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, Info, Loader2, ShieldCheck, Sparkles } from 'lucide-react'
import { getFaceShapeIcon } from '@/config/face-analysis'
import { getFaceShapeContent } from '@/config/face-shape-content'
import { FaceLandmarkMeshOverlay } from '@/components/face-analysis/FaceLandmarkMeshOverlay'
import { FaceLandmarkMetricVisual } from '@/components/face-analysis/FaceLandmarkMetricVisual'
import { buildMeasuredFaceMetrics } from '@/lib/face-landmark-metrics'
import { analytics } from '@/lib/analytics'
import { saveFaceAnalysisPhotoHandoff } from '@/lib/face-analysis-photo-handoff'
import { compressImage } from '@/utils/image'
import type { FaceLandmarkDetectionResult } from '@/lib/face-landmark-client'
import type { FaceAnalysisMetric, FaceGeometryAnalysis } from '@/types/face-analysis'

interface FreeFaceShapeResultProps {
  locale: string
  photoFile: File
  imageUrl: string
  geometry: FaceGeometryAnalysis
  detection: FaceLandmarkDetectionResult
}

export function FreeFaceShapeResult({
  locale,
  photoFile,
  imageUrl,
  geometry,
  detection,
}: FreeFaceShapeResultProps) {
  const router = useRouter()
  const [isContinuing, setIsContinuing] = useState(false)

  if (geometry.status !== 'measured' || !geometry.measuredShape || !geometry.ratios) return null

  const guide = getFaceShapeContent(geometry.measuredShape)
  if (!guide) return null
  const continuationFaceShape = guide.slug

  const ShapeIcon = getFaceShapeIcon(geometry.measuredShape)
  const metrics = buildMeasuredFaceMetrics(
    geometry.measuredShape,
    geometry.measuredConfidence ?? 0.6,
    geometry,
    { interpretation: 'landmark-only' },
  ) ?? []
  const summaryMetrics = metrics.filter((metric) => metric.id !== 'faceShape' && metric.id !== 'symmetry').slice(0, 4)
  const matchLabel = getGeometryMatchLabel(geometry.measuredConfidence)
  const closestAlternative = geometry.alternativeShapes?.[0]

  async function continueTo(
    destination: 'face_analysis' | 'virtual_try_on',
    path: string,
    ctaLocation: 'result_summary_mobile' | 'result_next_step',
  ) {
    if (isContinuing) return

    setIsContinuing(true)
    analytics.trackFaceShapeDetectorCta(continuationFaceShape, destination, ctaLocation)

    const query = new URLSearchParams({
      source: 'free-face-shape-detector',
      faceShape: continuationFaceShape,
    })

    try {
      const optimizedPhoto = await compressImage(photoFile, undefined, undefined, {
        profile: 'user-photo',
      })
      const handoffId = await saveFaceAnalysisPhotoHandoff(optimizedPhoto)
      query.set('photoHandoff', handoffId)
      analytics.trackFaceShapeDetectorPhotoHandoff(continuationFaceShape, 'stored')
    } catch {
      // The funnel remains usable when private browsing or storage policies block IndexedDB.
      // Face Analysis will ask the user to choose a photo again.
      analytics.trackFaceShapeDetectorPhotoHandoff(continuationFaceShape, 'fallback')
    }

    router.push(`/${locale}/${path}?${query.toString()}`)
  }

  const continueToFaceAnalysis = () => continueTo('face_analysis', 'face-analysis', 'result_next_step')
  const continueToTryOn = () => continueTo('virtual_try_on', 'try-on/glasses', 'result_next_step')
  const continueToFaceAnalysisMobile = () => continueTo('face_analysis', 'face-analysis', 'result_summary_mobile')
  const continueToTryOnMobile = () => continueTo('virtual_try_on', 'try-on/glasses', 'result_summary_mobile')

  if (!isValidLocale(locale) || locale === 'en') {
    return (
      <div className={ui.result} aria-live="polite">
        <div className={`${ui.hero} ${ui.free}`}>
          <section data-testid="face-shape-result-summary" className={`order-1 lg:order-2 ${ui.summary}`}>
            <p className={ui.eyebrow}><ScanFace size={17} /> Your free face shape result</p>
            <h2 className={ui.title} aria-label={guide.name}>Likely <em>{guide.name.toLowerCase()}.</em></h2>
            <div className={ui.pills}>
              <span>{matchLabel}</span><span>{geometry.qualityScore}% photo quality</span>
            </div>
            <p className={ui.body}>
              {guide.shortDefinition}
              {closestAlternative && <> <span className="capitalize">{closestAlternative}</span> is the closest alternative.</>}
            </p>
            <dl className={ui.facts}>
              {summaryMetrics.map(metric => (
                <div key={metric.id}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>
              ))}
            </dl>
          </section>
          <section data-testid="face-shape-result-next-step" className={`order-2 lg:order-3 lg:col-span-2 ${ui.quick}`}>
            <div className={`lg:hidden ${ui.actions}`} aria-label="Continue with your result">
              <button type="button" disabled={isContinuing} aria-busy={isContinuing}
                aria-label="See frames that suit my face" className={ui.primary}
                onClick={() => window.matchMedia?.('(min-width: 1024px)').matches ? continueToFaceAnalysis() : continueToFaceAnalysisMobile()}>
                {isContinuing ? 'Preparing…' : 'See frames for me'} <ArrowRight />
              </button>
              <button type="button" disabled={isContinuing} aria-busy={isContinuing}
                aria-label="Try on frames now" className={ui.secondary}
                onClick={() => window.matchMedia?.('(min-width: 1024px)').matches ? continueToTryOn() : continueToTryOnMobile()}>
                Try on my photo
              </button>
            </div>
            <p className={ui.note}><ShieldCheck size={16} /> Processed on this device. No credits used.</p>
          </section>
          <section data-testid="face-shape-result-photo" className={`order-3 lg:order-1 ${ui.portrait}`}>
            <Image src={imageUrl} alt="Photo measured for the free face-shape result" fill unoptimized className="object-cover" />
            <FaceLandmarkMeshOverlay imageUrl={imageUrl} detection={detection} light showStatus={false}
              className="pointer-events-none absolute inset-0 h-full w-full" />
            <span className={ui.tag}>On this device</span>
          </section>
        </div>
        <section className={ui.signals}>
          <h3 className={ui.subheading}>Why this result?</h3>
          <ul>
            {geometry.signals.slice(0, 4).map(signal => (
              <li key={signal}><CheckCircle2 />{signal}</li>
            ))}
          </ul>
          <Link href={`/${locale}/face-shapes/${guide.slug}`}
            onClick={() => analytics.trackFaceShapeDetectorCta(guide.slug, 'face_shape_guide', 'result_face_shape_guide')}>
            {guide.name} face guide <ArrowRight className="inline" />
          </Link>
        </section>
        <section className={ui.block}>
          <span className="sr-only">Measured face details</span>
          <FaceMeasurements metrics={metrics} landmarkOnly renderVisual={metric => (
            <FaceLandmarkMetricVisual metric={metric} landmarks={detection.landmarks} />
          )} />
          {geometry.warnings.length > 0 && <p className="mt-4 rounded-lg bg-amber-50 p-4 text-amber-800">{geometry.warnings.join(' ')}</p>}
          <details className={ui.help}>
            <summary>What each measurement means</summary>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {metrics.map(metric => (
                <div key={metric.id}><dt className="font-semibold">{metric.label}</dt><dd>{metric.detail}</dd></div>
              ))}
            </dl>
          </details>
          <p className={ui.note}><Info size={16} /> Angle, expression, hair and lighting can affect the estimate. Raw landmarks stay in your browser.</p>
        </section>
        <section className={ui.next}>
          <p className={ui.eyebrow}>Your next step</p>
          <h3 className={ui.heading}>Put your result <em>to work.</em></h3>
          <p className={ui.body}>Get personalized frame directions with Glasses Advisor, or try a frame you already like.</p>
          <div className={ui.actions}>
            <button type="button" className={ui.primary} onClick={continueToFaceAnalysis} disabled={isContinuing}
              aria-label="Get personalized frame recommendations">
              {isContinuing ? 'Preparing your photo…' : 'Get frame advice'} <ArrowRight />
            </button>
            <button type="button" className={ui.secondary} onClick={continueToTryOn} disabled={isContinuing}
              aria-label="Try on your photo">Try on my photo</button>
          </div>
          <p className={ui.note}><ShieldCheck size={16} /> When you continue, a compressed copy is kept temporarily in this browser. You decide when to upload.</p>
        </section>
      </div>
    )
  }

  const copy = detectorLabels(locale)
  const displayMetrics = metrics.map(metric => describeMetric(copy, metric, guide.slug))
  const match = matchLabel === 'Strong geometry match' ? copy.strong
    : matchLabel === 'Likely geometry match' ? copy.likelyMatch : copy.close

  return (
    <div className="flex flex-col gap-y-5 [overflow-wrap:anywhere]" aria-live="polite">
      {/* Put the result and next action before the full-height photo on narrow screens. */}
      <div className="grid gap-4 lg:grid-cols-[minmax(260px,0.78fr)_minmax(0,1.22fr)]">
        <section data-testid="face-shape-result-summary" className="order-1 rounded-lg border border-gray-200 bg-white p-5 shadow-sm sm:p-6 lg:order-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{copy.likely}</p>
          <div className="mt-3 flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
              <ShapeIcon className="h-7 w-7" />
            </span>
            <div>
              <h3 className="text-3xl font-bold text-gray-950">{copy[guide.slug]}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                  {match}
                </span>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                  {copy.quality} · <bdi>{geometry.qualityScore}%</bdi>
                </span>
              </div>
              {closestAlternative && (
                <p className="mt-2 text-xs text-gray-500">
                  {copy.alternative} · <span className="font-semibold capitalize text-gray-700">{copy[closestAlternative]}</span>
                </p>
              )}
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-gray-600">{copy[`${guide.slug}Text`]}</p>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row lg:hidden" aria-label={copy.next}>
            <button
              type="button"
              onClick={continueToFaceAnalysisMobile}
              disabled={isContinuing}
              aria-busy={isContinuing}
              className="inline-flex flex-1 items-center justify-center rounded-lg bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-wait disabled:opacity-75"
            >
              {isContinuing ? copy.prepare : copy.advice}
              {!isContinuing && <ArrowRight className="ms-2 h-4 w-4 shrink-0 rtl:rotate-180" />}
            </button>
            <button
              type="button"
              onClick={continueToTryOnMobile}
              disabled={isContinuing}
              aria-busy={isContinuing}
              className="inline-flex flex-1 items-center justify-center rounded-lg border border-violet-200 bg-white px-4 py-3 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:cursor-wait disabled:opacity-75"
            >
              {copy.tryOn}
              <ArrowRight className="ms-2 h-4 w-4 shrink-0 rtl:rotate-180" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-gray-100 pt-5">
            {displayMetrics.filter(metric => metric.id !== 'faceShape' && metric.id !== 'symmetry').slice(0, 4).map((metric) => (
              <div key={metric.id}>
                <p className="text-xs text-gray-500">{metric.label}</p>
                <p className="mt-0.5 text-sm font-semibold text-gray-950">{metric.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-gray-100 pt-5">
            <p className="text-sm font-semibold text-gray-950">{copy.why}</p>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {geometry.signals.slice(0, 4).map((signal) => (
                <li key={signal} className="flex items-start gap-2 text-sm leading-5 text-gray-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                  <span>{describeSignal(copy, signal, guide.slug)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      <section data-testid="face-shape-result-next-step" className="order-2 overflow-hidden rounded-lg border border-violet-200 bg-gradient-to-r from-violet-50 via-blue-50 to-white p-5 shadow-sm sm:p-6 lg:order-3 lg:col-span-2">
        <div className="sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-violet-800">
              <Sparkles className="h-4 w-4" />
              {copy.next}
            </div>
            <h3 className="mt-2 text-xl font-bold text-gray-950 sm:text-2xl">
              {copy.recommendations}
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-700">
              {copy.offer}
            </p>
          </div>
          <div className="mt-5 flex w-full shrink-0 flex-col gap-3 sm:mt-0 sm:w-64 lg:w-80">
            <button
              type="button"
              onClick={continueToFaceAnalysis}
              disabled={isContinuing}
              aria-busy={isContinuing}
              className="inline-flex w-full items-center justify-center rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:cursor-wait disabled:opacity-75"
            >
              {isContinuing ? (
                <>
                  <Loader2 className="me-2 h-4 w-4 animate-spin" />
                  {copy.prepare}
                </>
              ) : (
                <>
                  {copy.advice}
                  <ArrowRight className="ms-2 h-4 w-4 shrink-0 rtl:rotate-180" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={continueToTryOn}
              disabled={isContinuing}
              aria-busy={isContinuing}
              className="inline-flex w-full items-center justify-center rounded-lg border border-violet-200 bg-white px-5 py-3 text-sm font-semibold text-violet-800 transition-colors hover:border-violet-300 hover:bg-violet-50 disabled:cursor-wait disabled:opacity-75"
            >
              {copy.tryOn}
              <ArrowRight className="ms-2 h-4 w-4 shrink-0 rtl:rotate-180" />
            </button>
            <div className="flex items-start gap-2 text-xs leading-5 text-gray-600">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-600" />
              <span>
                {copy.privacy}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 border-t border-violet-100 pt-4 text-sm">
          <Link
            href={`/${locale}/face-shapes/${guide.slug}`}
            onClick={() => analytics.trackFaceShapeDetectorCta(guide.slug, 'face_shape_guide', 'result_face_shape_guide')}
            className="font-semibold text-blue-700 hover:text-blue-900"
          >
            {copy.guide} · {copy[guide.slug]} <ArrowRight className="ms-1 inline h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

        <section data-testid="face-shape-result-photo" className="order-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:order-1">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[360px] overflow-hidden rounded-lg bg-gray-100">
            <Image
              src={imageUrl}
              alt={copy.photo}
              fill
              unoptimized
              sizes="(max-width: 1024px) 100vw, 360px"
              className="object-cover"
            />
            <FaceLandmarkMeshOverlay
              imageUrl={imageUrl}
              detection={detection}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          </div>
          <p className="mt-2 text-center text-xs text-gray-500">
            {copy.mesh}
          </p>
        </section>
      </div>

      <DeferredMeasurementDetails copy={copy} metrics={displayMetrics} detection={detection} warnings={geometry.warnings.map(message => describeWarning(copy, message))} />

      <div className="flex items-start gap-2 text-xs leading-5 text-gray-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>
          {copy.disclaimer}
        </p>
      </div>
    </div>
  )
}

function DeferredMeasurementDetails({
  copy,
  metrics,
  detection,
  warnings,
}: {
  copy: DetectorLabels
  metrics: FaceAnalysisMetric[]
  detection: FaceLandmarkDetectionResult
  warnings: string[]
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [shouldRender, setShouldRender] = useState(false)

  useEffect(() => {
    if (shouldRender) return

    if (typeof IntersectionObserver === 'undefined') {
      setShouldRender(true)
      return
    }

    const node = containerRef.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true)
          observer.disconnect()
        }
      },
      { rootMargin: '240px 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [shouldRender])

  return (
    <div ref={containerRef}>
      {shouldRender ? (
        <MeasurementDetails copy={copy} metrics={metrics} detection={detection} warnings={warnings} />
      ) : (
        <section
          className="min-h-24 rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:min-h-28 sm:p-5"
          aria-label={copy.details}
        >
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <h3 className="text-sm font-semibold text-gray-950">{copy.details}</h3>
          </div>
          <p className="mt-2 text-xs leading-5 text-gray-500">
            {copy.defer}
          </p>
        </section>
      )}
    </div>
  )
}

function MeasurementDetails({
  copy,
  metrics,
  detection,
  warnings,
}: {
  copy: DetectorLabels
  metrics: FaceAnalysisMetric[]
  detection: FaceLandmarkDetectionResult
  warnings: string[]
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <h3 className="text-sm font-semibold text-gray-950">{copy.details}</h3>
        </div>
        <div className="mt-1 flex items-start gap-1.5 text-xs leading-5 text-gray-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {copy.computed}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {metrics.map((metric) => (
          <div
            key={metric.id}
            className="rounded-lg border border-gray-200 bg-white p-3 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-4"
            title={metric.detail}
          >
            <p className="text-xs font-semibold text-gray-950">{metric.label}</p>
            <FaceLandmarkMetricVisual metric={metric} landmarks={detection.landmarks} />
            <p className="mt-2 text-xs font-semibold text-blue-700 sm:mt-3 sm:text-sm">{metric.value}</p>
            <p className={`mt-1 text-[11px] font-semibold sm:text-xs ${metric.id === 'faceShape' ? 'text-green-600' : 'text-gray-950'}`}>
              {metric.id === 'faceShape' ? `${metric.score}% ${copy.match}` : metric.caption}
            </p>
          </div>
        ))}
      </div>

      {warnings.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
          {warnings.join(' ')}
        </div>
      )}

      <details className="mt-4 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-gray-800">
          {copy.meaning}
        </summary>
        <dl className="mt-3 grid gap-3 text-xs leading-5 text-gray-600 sm:grid-cols-2 lg:grid-cols-3">
          {metrics.map((metric) => (
            <div key={metric.id}>
              <dt className="font-semibold text-gray-900">{metric.label}</dt>
              <dd>{metric.detail}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  )
}

function getGeometryMatchLabel(confidence?: number) {
  if ((confidence ?? 0) >= 0.82) return 'Strong geometry match'
  if ((confidence ?? 0) >= 0.7) return 'Likely geometry match'
  return 'Close geometry match'
}
