import { publicMerchantImageUrl, isLoopbackImageUrl } from '@/lib/is-loopback-image-url'
import { validateMerchantFrameReadiness, type MerchantFrameReadinessInput } from './merchant-frame-readiness'

/** Evaluate only already-authorized, stored frames. This is not an access or generation grant. */
export type StylistFrame = MerchantFrameReadinessInput & {
  id: string
  merchantId: string
  price?: number | null
  currency?: string | null
}

export type StylistContext = {
  merchantId: string
  /** An empty selection denies all frames. Omit only for the entire merchant catalog. */
  frameIds?: readonly string[]
  /** Effective plan + experience permissions, not raw preferences. Default deny. */
  tryOnAllowed?: boolean
  /** Requires both permission and a resolved merchant inquiry action. */
  inquiryAllowed?: boolean
}

export type StylistAssessment = {
  recommendable: boolean
  budgetable: boolean
  tryOn: boolean
  purchasable: boolean
  inquiry: boolean
  issues: string[]
}

// A price comparison requires known units on both sides. Monetary amounts remain integers.
// Reject unassigned or local codes, even though Intl.NumberFormat may format them.
const currencyIntl = Intl as typeof Intl & {
  supportedValuesOf?: (key: 'currency') => string[]
}
const knownCurrencies = new Set<string>(currencyIntl.supportedValuesOf?.('currency') ?? [])

export function isStylistCurrency(code?: string | null): boolean {
  return knownCurrencies.has(code?.trim().toUpperCase() ?? '')
}

function eligibleAddress(value: string | null | undefined): boolean {
  const url = value?.trim()
  if (!url || /\s|\\/u.test(url) || !publicMerchantImageUrl(url) || isLoopbackImageUrl(url)) return false
  if (url.startsWith('/')) return !url.startsWith('//')
  return /^https?:\/\/[^/]/i.test(url)
}

/**
 * Capabilities within the Stylist shortlist only. No link checking, availability or fit claims.
 * Keep v2 import and recommendation rules intact, including their malformed-link rejection.
 * Budget comparisons must additionally match the shopper's currency and maximum in the ranker.
 */
export function assessStylistFrame(frame: StylistFrame, context: StylistContext): StylistAssessment {
  if (!frame.id?.trim() || !context.merchantId?.trim() || frame.merchantId !== context.merchantId
      || (context.frameIds !== undefined && !context.frameIds.includes(frame.id))) {
    return { recommendable: false, budgetable: false, tryOn: false, purchasable: false, inquiry: false, issues: ['OUT_OF_SCOPE'] }
  }

  const base = validateMerchantFrameReadiness(frame)
  const issues = new Set([...base.issues, ...base.warnings])
  if (frame.status !== 'ACTIVE') issues.add('FRAME_NOT_ACTIVE')
  const image = eligibleAddress(frame.imageUrl)
  const link = eligibleAddress(frame.productUrl)
  if (!image) issues.add('MISSING_IMAGE_URL')
  if (!link) issues.add(frame.productUrl?.trim() ? 'INVALID_PRODUCT_URL' : 'MISSING_PRODUCT_URL')
  const price = frame.price != null && Number.isSafeInteger(frame.price) && frame.price >= 0
  const currency = isStylistCurrency(frame.currency)
  if (!price) issues.add(frame.price == null ? 'MISSING_PRICE' : 'INVALID_PRICE')
  if (!currency) issues.add('INVALID_CURRENCY')

  // A manual/CSV frame can be legitimate without a URL. Never silently remove a bad link.
  const recommendable = base.recommendationReady && image && (!frame.productUrl?.trim() || link)
  return {
    recommendable,
    budgetable: recommendable && price && currency,
    tryOn: recommendable && context.tryOnAllowed === true,
    purchasable: recommendable && link,
    inquiry: recommendable && context.inquiryAllowed === true,
    issues: Array.from(issues),
  }
}
