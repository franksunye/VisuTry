'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter, useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { returnCopy } from '@/components/payments/returnCopy'
import { localizedPath } from '@/lib/localized-path'

function CancelContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const params = useParams()
  const locale = params.locale as string | undefined
  const t = returnCopy(locale)
  const { data: session, status } = useSession()
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [countdown, setCountdown] = useState(10)

  useEffect(() => {
    // 获取 session_id 参数
    const id = searchParams?.get('session_id') || null
    setSessionId(id)
  }, [searchParams])

  useEffect(() => {
    // 倒计时自动跳转
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    } else {
      router.push(localizedPath(locale, '/pricing'))
    }
  }, [countdown, locale, router])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">{t.loading}</p>
        </div>
      </div>
    )
  }

  return (
    <main className="vt-feature vt-stage">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <span className="vt-k">{t.cancelled}</span>
        <h1>{t.incomplete}</h1>
        <p>{t.retry}</p>
        {locale !== 'en' && sessionId && (
          <small>{t.transaction} · <bdi className="break-all">{sessionId}</bdi></small>
        )}
        <div className="vt-ctas">
          <Link href={localizedPath(locale, '/pricing')} className="vt-pill">{t.pricing}</Link>
          <Link href={localizedPath(locale, locale === 'en' ? '/try-on/glasses' : '/try-on')} className="vt-text">{t.tryOn}</Link>
          <Link href={localizedPath(locale, session ? '/dashboard' : '/')} className="vt-text">{session ? t.dashboard : t.home}</Link>
        </div>
        <small>{t.toPricing.replace('{n}', String(countdown))} · <a href="mailto:support@visutry.com">{t.help}</a></small>
      </div>
      <div className="vt-portrait" />
    </main>
  )
}

export default function CancelPage() {
  const t = returnCopy(useParams().locale as string | undefined)
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">{t.loading}</p>
        </div>
      </div>
    }>
      <CancelContent />
    </Suspense>
  )
}
