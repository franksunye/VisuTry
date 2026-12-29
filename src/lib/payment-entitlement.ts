/** Public checkout intent is only a display hint, never an authorization input. */
const PREMIUM_PLAN_IDS = new Set([
  'PREMIUM_MONTHLY',
  'PREMIUM_MONTHLY_PROMO',
  'PREMIUM_YEARLY',
  'PREMIUM_YEARLY_PROMO',
])

export interface ConsumerBalanceSnapshot {
  creditsPurchased: number
  creditsUsed: number
  premiumUsageCount: number
  freeTrialsUsed: number
  isPremiumActive: boolean
  currentSubscriptionType: string | null
}

export function expectedPremiumPlan(value: string | null): string | null {
  return value && PREMIUM_PLAN_IDS.has(value) ? value : null
}

export function isPremiumCheckoutReady(
  expectedPlan: string,
  balance: Pick<ConsumerBalanceSnapshot, 'isPremiumActive' | 'currentSubscriptionType'>,
): boolean {
  return balance.isPremiumActive && balance.currentSubscriptionType === expectedPlan
}

/** Read-only. Never grants a credit or unlocks a report. */
export async function confirmCreditReceipt(id: string): Promise<boolean> {
  if (!id.startsWith('cs_')) return false
  const response = await fetch(`/api/payment/conversion?session_id=${encodeURIComponent(id)}`, { cache: 'no-store' })
  if (!response.ok) return false
  const receipt = await response.json()
  const product = receipt?.data?.productType
  return receipt?.status === 'completed' && receipt.data?.transactionId === id
    && (product === 'CREDITS_PACK' || product === 'CREDITS_PACK_PROMO_60')
}
