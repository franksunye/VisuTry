'use client'

import Link from 'next/link'
import { analytics } from '@/lib/analytics'

/** The public demo never forwards a shopper session or private result to signup. */
export function DemoMerchantPreview() {
  return (
    <p className="mx-auto mt-6 max-w-4xl text-center text-sm leading-6 text-slate-700">
      Sell eyewear?{' '}
      <Link href="/en/merchant?commercialIntent=FREE" prefetch={false}
        onClick={() => analytics.trackBusinessCtaClicked({
          locale: 'en', ctaLocation: 'business_closing_cta', intentType: 'self_service_start',
        })}
        className="font-semibold text-blue-700 underline underline-offset-4">
        Preview your own frames for free
      </Link>
    </p>
  )
}
