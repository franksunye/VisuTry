'use client'

import { reportOffer, type ReportKind } from './report-offer'
import ui from './FaceStudio.module.css'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { Lock, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { FACE_ANALYSIS_LAYOUT, isCanonicalFaceShape } from '@/config/face-analysis'
import { PRICE_CONFIG, QUOTA_CONFIG } from '@/config/pricing'
import { analytics } from '@/lib/analytics'

interface UnlockCreditsBannerProps {
  onUnlock: () => void
  isLoading?: boolean
  faceShape?: string
  previewBestFrames?: string[]
  reportKind: ReportKind
  reportId: string
  placement?: 'primary' | 'bottom'
}

export function UnlockCreditsBanner({
  onUnlock,
  isLoading,
  faceShape,
  previewBestFrames,
  reportKind,
  reportId,
  placement = 'primary',
}: UnlockCreditsBannerProps) {
  const t = useTranslations('faceAnalysis.unlock')
  const params = useParams()
  const searchParams = useSearchParams()
  const locale = (params.locale as string) || 'en'
  const offer = reportOffer(locale)
  const taskId = reportId || searchParams.get('taskId')?.trim() || ''
  const price = (PRICE_CONFIG.CREDITS_PACK / 100).toFixed(2)
  // These are already-public lockedTeaser strings returned by the API.
  // Never fabricate match scores, rankings, or paid fit explanations.
  const shapeName = locale === 'en' && faceShape && isCanonicalFaceShape(faceShape)
    ? faceShape : null
  const paywallHref = taskId
    ? `/${locale}/pricing?source=face-analysis-unlock&taskId=${encodeURIComponent(taskId)}`
    : null

  const entry = { 'data-report-entry': placement, 'data-report-kind': reportKind }
  const trackClick = () => {
    if (faceShape) {
      analytics.trackFaceAnalysisUnlockClick(faceShape, 'face_analysis', placement)
    }
  }

  const handleFallbackClick = () => {
    trackClick()
    onUnlock()
  }

  const buttonContent = isLoading ? (
    <>
      <div className="w-4 h-4 mr-2 border-2 border-white rounded-full border-t-transparent animate-spin" />
      {t('redirecting')}
    </>
  ) : (
    <>
      <Lock className="w-4 h-4 mr-2" />
      {t('button', { price })}
    </>
  )

  if (placement === 'bottom') {
    if (!paywallHref) return null
    return (
      <div className={ui.endOffer} data-testid="face-analysis-bottom-unlock">
        <Link {...entry} href={paywallHref} onClick={trackClick}
          className={locale === 'en' ? ui.primary : FACE_ANALYSIS_LAYOUT.primaryButton}>
          <Lock size={16} aria-hidden />
          <span>{offer.bottom} · <bdi dir="ltr">${price}</bdi></span>
        </Link>
      </div>
    )
  }

  if (locale === 'en') {
    return (
      <div className={ui.offer}>
        {shapeName && !!previewBestFrames?.length && (
          <p data-testid="advisor-personalized-unlock-preview" className={ui.detail}>
            <strong>{previewBestFrames.join(' · ')}</strong> for your <strong>{shapeName} face</strong>.{' '}
            {reportKind === 'ranked' ? 'See why they work and compare two more.' : offer.standard}
          </p>
        )}
        {reportKind === 'measured' && <p className={ui.detail}>{offer.measured}</p>}
        <div className={ui.actions}>
          {paywallHref ? (
            <Link {...entry} href={paywallHref} onClick={trackClick} className={ui.primary}>{buttonContent}</Link>
          ) : (
            <button type="button" onClick={handleFallbackClick} disabled={isLoading} className={ui.primary}>{buttonContent}</button>
          )}
        </div>
        <p className={ui.note}><Lock size={15} /> One time · Includes {QUOTA_CONFIG.CREDITS_PACK} credits · No subscription</p>

      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 p-4 sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            {offer.bottom}
          </h3>
          <ul className="mt-2 space-y-1 text-sm text-gray-600">
            <li>{offer[reportKind]}</li>
            <li>{t('feature2', { count: QUOTA_CONFIG.CREDITS_PACK })}</li>
            <li>{t('feature3')}</li>
          </ul>
        </div>
        <div className="order-first flex flex-col items-stretch gap-2 sm:items-end md:order-none">
          <p className="text-sm text-gray-600 text-right">{t('price', { price })}</p>
          {paywallHref ? (
            <Link
              {...entry}
              href={paywallHref}
              onClick={trackClick}
              className={FACE_ANALYSIS_LAYOUT.primaryButton}
            >
              {buttonContent}
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleFallbackClick}
              disabled={isLoading}
              className={FACE_ANALYSIS_LAYOUT.primaryButton}
            >
              {buttonContent}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function ReportBenefits({ reportKind }: { reportKind: ReportKind }) {
  const t = useTranslations('faceAnalysis.unlock')
  const price = (PRICE_CONFIG.CREDITS_PACK / 100).toFixed(2)
  return (
    <section className={ui.benefits}>
      <h4>{reportKind === 'measured' ? 'Your frame guide' : t('title')}</h4>
      <ul>
        {reportKind === 'ranked' && <li>Fit notes for each frame and styles to reconsider</li>}
        {reportKind === 'measured' && <li>General frame guidance based on your face shape</li>}
        <li>{t('feature2', { count: QUOTA_CONFIG.CREDITS_PACK })}</li>
        <li>{reportOffer('en').cost}</li>
        <li>{reportOffer('en').access}</li>
      </ul>
      <p>{t('price', { price })}</p>
    </section>
  )
}
