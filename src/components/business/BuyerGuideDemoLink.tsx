'use client'

import Link from 'next/link'
import { buyerSoftwareGuide } from '@/config/business-resources'
import { analytics } from '@/lib/analytics'
import { AnalyticsEvent } from '@/lib/analytics-events'

// Navigation intent only. Neither a confirmed demo view nor a sales lead.
type DemoPlacement = 'buyer_software_guide' | 'glasses_landing_footer'

function trackDemoNavigation(placement: DemoPlacement) {
  analytics.trackCustomEvent(AnalyticsEvent.B2bResourceNavigated, {
    resource_id: 'visutry-demo-optical',
    resource_type: 'hosted_store_demo',
    placement,
    source_page: placement === 'glasses_landing_footer' ? '/en/try-on/glasses' : `/en${buyerSoftwareGuide.path}`,
    entry_point: 'b2b',
    actor_type: 'merchant_prospect',
    journey_type: 'visutry_b2b_acquisition',
  })
}

export function BuyerGuideDemoLink({
  className,
  placement = 'buyer_software_guide',
}: {
  className: string
  placement?: DemoPlacement
}) {
  return (
    <Link
      href="/en/store/visutry-demo-optical"
      prefetch={false}
      className={className}
      onClick={() => trackDemoNavigation(placement)}
    >
      {placement === 'glasses_landing_footer' ? 'Explore the demo store' : 'Open VisuTry Demo Optical'}
    </Link>
  )
}

export function GlassesMerchantDemo({ locale, type }: { locale: string; type: string }) {
  if (locale !== 'en' || type !== 'glasses') return null
  return (
    <p className="mt-6 text-center text-sm leading-6 text-gray-600">
      Sell eyewear?{' '}
      <BuyerGuideDemoLink
        placement="glasses_landing_footer"
        className="font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900"
      />
    </p>
  )
}
