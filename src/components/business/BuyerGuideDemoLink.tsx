'use client'

import Link from 'next/link'
import { buyerSoftwareGuide } from '@/config/business-resources'
import { analytics } from '@/lib/analytics'
import { AnalyticsEvent } from '@/lib/analytics-events'

// Navigation intent only. Neither a confirmed demo view nor a sales lead.
function trackDemoNavigation() {
  analytics.trackCustomEvent(AnalyticsEvent.B2bResourceNavigated, {
    resource_id: 'visutry-demo-optical',
    resource_type: 'hosted_store_demo',
    placement: 'buyer_software_guide',
    source_page: `/en${buyerSoftwareGuide.path}`,
    entry_point: 'b2b',
    actor_type: 'merchant_prospect',
    journey_type: 'visutry_b2b_acquisition',
  })
}

export function BuyerGuideDemoLink({ className }: { className: string }) {
  return (
    <Link
      href="/en/store/visutry-demo-optical"
      prefetch={false}
      className={className}
      onClick={trackDemoNavigation}
    >
      Open VisuTry Demo Optical
    </Link>
  )
}
