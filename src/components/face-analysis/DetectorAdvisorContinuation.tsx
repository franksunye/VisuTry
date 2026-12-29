'use client'

import { useSearchParams } from 'next/navigation'
import { ReactNode } from 'react'
import { ArrowLeft, HelpCircle, LockKeyhole, ShieldCheck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import ui from './FaceStudio.module.css'
import { LoginButton } from '@/components/auth/LoginButton'
import { FACE_ANALYSIS_CREDIT_COST, isCanonicalFaceShape } from '@/config/face-analysis'
import { PRICE_CONFIG, QUOTA_CONFIG } from '@/config/pricing'

/**
 * Contextual guest handoff, not a second marketing landing.
 *
 * Only the English Detector continuation opts in; ordinary /face-analysis,
 * invalid source/shape, and other locales keep the existing SEO landing.
 * The photo remains in the Detector's 30-minute IndexedDB handoff. Do NOT
 * consume or upload it before an authenticated user explicitly starts Advisor.
 */
export function DetectorAdvisorContinuation({
  locale,
  fallback,
}: {
  locale: string
  fallback: ReactNode
}) {
  const searchParams = useSearchParams()
  const faceShape = searchParams.get('faceShape')
  if (locale !== 'en' || searchParams.get('source') !== 'free-face-shape-detector' || !faceShape || !isCanonicalFaceShape(faceShape)) {
    return <>{fallback}</>
  }

  const shapeName = faceShape.charAt(0).toUpperCase() + faceShape.slice(1)
  const hasHandoff = Boolean(searchParams.get('photoHandoff'))
  const price = (PRICE_CONFIG.CREDITS_PACK / 100).toFixed(2)

  return (
    <main className={`${ui.shell} ${ui.wide}`}>
      <div className={`${ui.bar} px-5 md:px-9`}>
        <Link href="/en/face-shape-detector"><ArrowLeft size={16} /> Back</Link>
        <Link href="/en/pricing"><HelpCircle size={16} /> Pricing</Link>
      </div>
      <section data-testid="detector-advisor-continuation" className={`${ui.stage} ${ui.continuation}`}>
        <div>
          <p className={ui.eyebrow}>Continue with your result</p>
          <h1 className={ui.heading}>Keep your<br /><em>{faceShape}</em> result.</h1>
          <p className={ui.body}>
            {shapeName} face is your likely match. Sign in for personal frame directions with Glasses Advisor.
          </p>
          <div className="mt-5 rounded-2xl bg-white p-4">
            <p className="flex items-center gap-2 font-semibold">
              <LockKeyhole size={16} /> {FACE_ANALYSIS_CREDIT_COST} credit for your preview
            </p>
            <p className={ui.detail}>
              A full report is optional at ${price} with {QUOTA_CONFIG.CREDITS_PACK} Try-On credits included.
            </p>
          </div>
          <p className={ui.note}>
            <ShieldCheck size={16} />
            {hasHandoff
              ? 'Your photo is held temporarily in this browser and uploaded only when you start analysis. Reselect it if needed.'
              : 'Your photo was not carried over. You can select it again after sign-in.'}
          </p>
          <div className={ui.actions} data-testid="detector-advisor-primary-action">
            <LoginButton
              preserveCurrentUrl
              eventName="face_analysis_signin_click"
              eventParameters={{ source: 'detector_continuation' }}
              label="Sign in and continue with my result"
              className={ui.primary}
            />
            <Link href="/en/face-shape-detector" className={ui.link}>Use another photo</Link>
          </div>
        </div>
        <div className={ui.portrait}>
          <Image src="/assets/consumer15/self.webp" alt="Example portrait" fill unoptimized priority />
          <span className={ui.tag}>Example photo</span>
        </div>
      </section>
    </main>
  )
}
