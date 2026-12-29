'use client'

import Link from 'next/link'
import { ArrowRight, ScanFace } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { FaceAnalysisTaskResponse } from '@/types/face-analysis'
import { localizedPath } from '@/lib/localized-path'
import { Action, Row, displayDate } from './AccountUI'
import styles from './Account.module.css'

interface RecentFaceAnalysesProps {
  locale: string
  analyses: FaceAnalysisTaskResponse[]
}

export function RecentFaceAnalyses({ locale, analyses }: RecentFaceAnalysesProps) {
  const t = useTranslations('faceAnalysis.dashboard')
  const en = locale === 'en'
  const href = localizedPath(locale, '/face-analysis')
  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <h2>{en ? 'Face analyses' : t('title')}</h2>
        <Link href={href} className={styles.link}>{en ? 'New' : t('startAnalysis')} <ArrowRight size={18} aria-hidden /></Link>
      </div>
      {!analyses.length && (
        <div className={styles.blank}>
          <h3>{en ? 'Get your first report.' : t('empty')}</h3>
          {en && <p>See your shape for free or start a personal analysis.</p>}
          <Action href={href}>{en ? 'Analyze my face' : t('startAnalysis')}</Action>
        </div>
      )}
      {analyses.map(analysis => {
        const shape = analysis.basicResult?.faceShapeDisplayName || analysis.detectedShape || t('title')
        const confidence = analysis.basicResult?.confidence ?? analysis.confidence
        const done = analysis.status.toLowerCase() === 'completed'
        const full = analysis.reportUnlocked
        const access = full ? t('unlocked') : en ? 'Preview' : t('locked')
        const view = en ? full ? 'View full report' : 'View preview' : t('viewReport')
        const match = confidence == null ? '' : `${Math.round(confidence * 100)}%${en ? ' match' : ''} · `
        return (
          <Row key={analysis.id} href={`${href}?taskId=${encodeURIComponent(analysis.id)}`}
            title={`${shape} · ${done ? access : analysis.status}`}
            photo={analysis.userImageUrl} icon={<ScanFace aria-hidden />}
            caption={<time dateTime={String(analysis.createdAt)} title={displayDate(analysis.createdAt, locale)}>
              {done ? match + view : displayDate(analysis.createdAt, locale)}
            </time>} />
        )
      })}
    </section>
  )
}
