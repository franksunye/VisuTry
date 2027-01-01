"use client"

import { useState, useRef } from "react"
import { isSecondFrameCheckout, pricingReturn } from '@/components/payments/checkout-draft'
import { pricingText } from './pricing-text'
import { useParams } from "next/navigation"
import { Check, Loader2 } from "lucide-react"
import { cn } from "@/utils/cn"
import { analytics, getCheckoutAttribution, type ProductType } from "@/lib/analytics"
import { localizedPath } from "@/lib/localized-path"
import { useQuota } from "@/hooks/useQuota"
import {
  appendMerchantContinuation,
  getMerchantContinuationFromUrl,
  merchantPricingPath,
  type MerchantContinuationContext,
} from '@/lib/commerce-handoff/merchant-continuation'

interface PricingPlan {
  id: string
  name: string
  description: string
  price: string
  period: string
  originalPrice?: string
  features: string[]
  buttonText: string
  popular: boolean
  icon: React.ReactNode
}

interface User {
  id: string
  isPremiumActive: boolean
  remainingTrials: number
}

interface PricingCardProps {
  plan: PricingPlan
  currentUser: User | null
}

function isCreditsPack(productId: string): boolean {
  return productId === "CREDITS_PACK" || productId === "CREDITS_PACK_PROMO_60"
}

export function PricingCard({ plan, currentUser }: PricingCardProps) {
  const [loading, setLoading] = useState(false)
  const params = useParams()
  const locale = params.locale as string | undefined
  const t = pricingText(locale)
  const quota = useQuota()
  const pricingHref = localizedPath(locale, '/pricing')
  const dashboardHref = localizedPath(locale, '/dashboard')
  const signInHref = localizedPath(locale, '/auth/signin')
  const creditsPack = isCreditsPack(plan.id)
  const signedOutButtonText = t(creditsPack ? "Sign in to buy credits" : "Sign in to subscribe")

  const merchantContinuation: MerchantContinuationContext | null = (() => {
    if (typeof window === 'undefined') return null
    return getMerchantContinuationFromUrl(`${window.location.pathname}${window.location.search}`)
  })()

  // Keep a report-unlock purchase bound to the report for every product. This
  // is a defense-in-depth guard for mobile navigation, refreshes, and browsers
  // that restore the pricing URL directly.
  const reportUnlockTaskId = (() => {
    if (typeof window === 'undefined') return null
    const url = new URL(window.location.href)
    if (url.searchParams.get('source') !== 'face-analysis-unlock') return null
    return url.searchParams.get('taskId')?.trim() || null
  })()

  const resumePath = typeof window !== 'undefined' && !merchantContinuation && !reportUnlockTaskId
    ? pricingReturn(locale, new URLSearchParams(window.location.search))
    : null
  const submitting = useRef(false)
  const handlePurchase = async () => {
    if (submitting.current) return
    // If the user is not signed in, return them to pricing after authentication.
    if (!currentUser) {
      const returnHref = merchantContinuation
        ? merchantPricingPath(merchantContinuation)
        : reportUnlockTaskId
        ? `${pricingHref}?source=face-analysis-unlock&taskId=${encodeURIComponent(reportUnlockTaskId)}`
        : resumePath
        ? pricingHref + window.location.search
        : pricingHref
      window.location.href = `${signInHref}?callbackUrl=${encodeURIComponent(returnHref)}`
      return
    }

    submitting.current = true
    setLoading(true)

    try {
      // Track purchase intent before creating the Stripe Checkout session.
      const userType = quota.userType
      const planPrice = parseFloat(plan.price.replace('$', '').replace('/month', '').replace('/year', ''))
      analytics.trackClickPurchase(
        plan.id as ProductType,
        planPrice,
        userType,
        reportUnlockTaskId ? 'face_analysis_report' : 'pricing'
      )

      const purchaseContext = reportUnlockTaskId ? 'face_analysis_report' : 'pricing'
      const successUrl = merchantContinuation
        ? `${window.location.origin}${appendMerchantContinuation(`${localizedPath(locale, '/success')}?session_id={CHECKOUT_SESSION_ID}`, merchantContinuation)}`
        : reportUnlockTaskId
        ? `${window.location.origin}${localizedPath(locale, '/face-analysis')}?conversion=face_analysis_unlock&taskId=${encodeURIComponent(reportUnlockTaskId)}&payment=success&checkout_product=${encodeURIComponent(plan.id)}&session_id={CHECKOUT_SESSION_ID}`
        : resumePath
        ? `${window.location.origin}${resumePath}&payment=success&checkout_product=${encodeURIComponent(plan.id)}&session_id={CHECKOUT_SESSION_ID}`
        : `${window.location.origin}${dashboardHref}?payment=success&checkout_product=${encodeURIComponent(plan.id)}&session_id={CHECKOUT_SESSION_ID}`
      const cancelUrl = merchantContinuation
        ? (() => {
            const url = new URL(`${window.location.origin}${merchantPricingPath(merchantContinuation)}`)
            url.searchParams.set('payment', 'cancelled')
            url.searchParams.set('checkout_product', plan.id)
            url.searchParams.set('checkout_value', String(planPrice))
            return url.toString()
          })()
        : reportUnlockTaskId
        ? `${window.location.origin}${pricingHref}?source=face-analysis-unlock&taskId=${encodeURIComponent(reportUnlockTaskId)}&payment=cancelled&checkout_product=${encodeURIComponent(plan.id)}&checkout_value=${planPrice}`
        : resumePath
        ? `${window.location.origin}${resumePath}&payment=cancelled&checkout_product=${encodeURIComponent(plan.id)}&checkout_value=${planPrice}`
        : `${window.location.origin}${pricingHref}?payment=cancelled&checkout_product=${encodeURIComponent(plan.id)}&checkout_value=${planPrice}`

      const response = await fetch("/api/payment/create-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productType: plan.id,
          successUrl,
          cancelUrl,
          ...(reportUnlockTaskId ? { unlockTaskId: reportUnlockTaskId } : {}),
          attribution: getCheckoutAttribution(locale),
          locale,
        }),
      })

      const data = await response.json()

      if (data.success && data.data.url) {
        analytics.trackBeginCheckout(plan.id as ProductType, planPrice, {
          checkoutSessionId: data.data.sessionId,
          purchaseContext,
          ...(reportUnlockTaskId ? { faceAnalysisTaskId: reportUnlockTaskId } : {}),
        })
        if (resumePath && isSecondFrameCheckout(new URLSearchParams(window.location.search), currentUser.id)) {
          analytics.trackCustomEvent('compare_second_checkout', { product_path: 'frame_compare', journey_type: 'pricing' })
        }
        window.location.href = data.data.url
      } else {
        throw new Error(data.error || "Failed to create payment session")
      }
    } catch (error) {
      console.error("Payment failed:", error)
      alert(t("Payment failed, please try again"))
    } finally {
      submitting.current = false
      setLoading(false)
    }
  }

  const isCurrentPlan = currentUser?.isPremiumActive &&
    (plan.id === "PREMIUM_MONTHLY" || plan.id === "PREMIUM_YEARLY")

  const isDisabled = loading || isCurrentPlan || Boolean(resumePath && !currentUser && quota.loading)

  return (
    <div data-offer={creditsPack ? 'credits' : 'subscription'} className={cn(
      "relative flex h-full flex-col bg-white rounded-2xl shadow-sm border transition-all duration-200",
      plan.popular
        ? "border-blue-500 ring-2 ring-blue-200 z-10"
        : "border-gray-200 hover:border-gray-300 hover:shadow-md"
    )}>
      {plan.popular && (
        <div className="absolute -top-3 inset-x-0 text-center">
          <span className="bg-blue-600 text-white px-4 py-1 rounded-full text-sm font-medium">
            {t("Most Popular")}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-6 md:px-4 lg:px-6">
        <div className="flex items-center mb-4">
          <div className={cn(
            "w-12 h-12 shrink-0 rounded-lg flex items-center justify-center me-4",
            plan.popular ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-600"
          )}>
            {plan.icon}
          </div>
          <div>
            <h3 className="text-xl font-semibold text-gray-900">{plan.name}</h3>
            <p className="text-gray-600 text-sm">{plan.description}</p>
          </div>
        </div>

        <div className="mb-6">
          <div className="flex flex-wrap items-baseline">
            <span className="text-3xl font-bold text-gray-900"><bdi dir="ltr">{plan.price}</bdi></span>
            <span className="text-gray-600 ms-2">/ {plan.period}</span>
          </div>
          {plan.originalPrice && (
            <div className="flex items-center mt-1">
              <span className="text-gray-500 line-through text-sm"><bdi dir="ltr">{plan.originalPrice}</bdi></span>
              <span className="text-green-600 text-sm ms-2 font-medium">{t("Save 17%")}</span>
            </div>
          )}
        </div>

        <ul className="flex flex-col gap-y-3 mb-8">
          {plan.features.map((feature, index) => (
            <li key={index} className="flex items-start">
              <Check className="w-5 h-5 text-green-500 me-3 mt-0.5 flex-shrink-0" />
              <span className="text-gray-700 text-sm">{feature}</span>
            </li>
          ))}
        </ul>

        <div className="mt-auto">
          {!merchantContinuation && (
            <p className="mb-3 text-sm font-semibold text-slate-700">
              {t(creditsPack
                ? 'One payment · No auto-renewal'
                : plan.id.includes('YEARLY') ? 'Renews annually until cancelled' : 'Renews monthly until cancelled')}
            </p>
          )}
          <button
            onClick={handlePurchase}
            disabled={isDisabled}
            className={cn(
              "w-full py-3 px-4 rounded-lg font-medium transition-colors",
              plan.popular
                ? "bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-400"
                : "bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-400",
              "disabled:cursor-not-allowed"
            )}
          >
            {loading ? (
              <div className="flex items-center justify-center">
                <Loader2 className="w-4 h-4 animate-spin me-2" />
                {t("Processing...")}
              </div>
            ) : isCurrentPlan ? (
              t("Current Plan")
            ) : !currentUser ? (
              signedOutButtonText
            ) : (
              plan.buttonText
            )}
          </button>

          {creditsPack && (
            <p className="text-xs text-gray-500 text-center mt-3">
              {t("Purchased credits do not expire. Images and generated results follow the plan's data-retention period.")}
            </p>
          )}

          {(plan.id === "PREMIUM_MONTHLY" || plan.id === "PREMIUM_YEARLY") && (
            <p className="text-xs text-gray-500 text-center mt-3">
              {t("Cancel anytime, no long-term contract")}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
