import { assessStylistFrame, isStylistCurrency, type StylistFrame } from '../../merchant/domain/stylist-catalog'
import { rankMerchantFrames, type RankableMerchantFrame, type ShopperAnalysisSignals } from './ranking'

export type StylistVariant = StylistFrame & RankableMerchantFrame & {
  /** Supply only a verified parent model. Never group unrelated SKUs by display name. */
  modelId?: string | null
  frameWidthMm?: number | null
  weightGrams?: number | null
}
type Preference = { style?: string; color?: string; material?: string }
export type StylistRequest = {
  merchantId: string
  allowedFrameIds?: readonly string[]
  signals?: ShopperAnalysisSignals
  preferred?: Preference
  /** Calculated on the server after hard eligibility checks and before the top-three cut. */
  preferencePoints?: (frame: StylistVariant) => number
  required?: Preference & {
    shape?: string
    widthClass?: string
    maxPrice?: number
    currency?: string
    maxWeightGrams?: number
    minWidthMm?: number
    maxWidthMm?: number
  }
}
type StylistChoice = { frameId: string; score: number; reason: string }
type StylistResult = {
  rankingVersion: 'stylist-v1' | 'stylist-v2'
  status: 'MATCH' | 'NO_MATCH' | 'CLARIFY' | 'CATALOG_UNAVAILABLE'
  frames: StylistChoice[]
}

const clean = (value?: string | null) => value?.trim().toLowerCase() ?? ''
const positive = (n?: number | null): n is number => n != null && Number.isFinite(n) && n > 0

/** Isolated scorer for validated inputs. Authorization, billing and retries remain with the application. */
export function rankStylistFrames(catalog: readonly StylistVariant[], request: StylistRequest): StylistResult {
  const result = (status: StylistResult['status'], frames: StylistChoice[] = []): StylistResult =>
    ({ rankingVersion: request.preferencePoints ? 'stylist-v2' : 'stylist-v1', status, frames })
  const { merchantId, allowedFrameIds: frameIds, required: hard = {}, preferred: soft = {}, signals = {} } = request
  const { maxPrice, minWidthMm, maxWidthMm, maxWeightGrams } = hard
  const currency = clean(hard.currency)
  if ((maxPrice !== undefined && (!Number.isSafeInteger(maxPrice) || maxPrice < 0 || !currency))
      || (currency && !isStylistCurrency(currency))
      || [minWidthMm, maxWidthMm, maxWeightGrams].some(v => v !== undefined && !positive(v))
      || (minWidthMm !== undefined && maxWidthMm !== undefined && minWidthMm > maxWidthMm)) {
    return result('CLARIFY')
  }

  let ready = false
  const choices = new Map<string, StylistChoice>()
  for (const frame of catalog) {
    const facts = assessStylistFrame(frame, { merchantId, frameIds })
    if (!facts.recommendable) continue
    ready = true
    if (currency && (!facts.budgetable || clean(frame.currency) !== currency)) continue
    if (maxPrice !== undefined && (frame.price == null || frame.price > maxPrice)) continue
    if (maxWeightGrams !== undefined && (!positive(frame.weightGrams) || frame.weightGrams > maxWeightGrams)) continue
    if (minWidthMm !== undefined && (!positive(frame.frameWidthMm) || frame.frameWidthMm < minWidthMm)) continue
    if (maxWidthMm !== undefined && (!positive(frame.frameWidthMm) || frame.frameWidthMm > maxWidthMm)) continue
    const tags = frame.styleTags.map(clean)
    if (hard.style && !tags.includes(clean(hard.style))) continue
    if ((['shape', 'widthClass', 'color', 'material'] as const).some(k => hard[k] && clean(frame[k]) !== clean(hard[k]))) continue

    // Keep the existing geometry score as a tie breaker behind explicit shopper preferences.
    const base = rankMerchantFrames([frame], signals, { merchantId }).frames[0]
    const hits = [
      soft.color && clean(frame.color) === clean(soft.color),
      soft.material && clean(frame.material) === clean(soft.material),
      soft.style && tags.includes(clean(soft.style)),
    ].filter(Boolean).length
    const preferencePoints = request.preferencePoints?.(frame) ?? 0
    const score = (hits + preferencePoints) * 101 + base.score
    const evidence = [frame.color, frame.material, frame.shape, frame.widthClass, ...frame.styleTags]
    if (positive(frame.frameWidthMm)) evidence.push(frame.frameWidthMm + ' mm')
    if (positive(frame.weightGrams)) evidence.push(frame.weightGrams + ' g')
    if (facts.budgetable && frame.currency && frame.price != null) {
      const fmt = new Intl.NumberFormat('en-US', {style:'currency',currency:frame.currency.trim().toUpperCase()})
      evidence.push(fmt.format(frame.price / (10 ** (fmt.resolvedOptions().maximumFractionDigits ?? 2))))
    }
    const item = {frameId: frame.id, score, reason: evidence.filter(Boolean).join(' · ')}
    const key = frame.modelId?.trim() ? 'model:' + frame.modelId.trim() : 'id:' + frame.id
    const current = choices.get(key)
    if (!current || score > current.score || (score === current.score && frame.id < current.frameId)) choices.set(key, item)
  }
  if (!ready) return result('CATALOG_UNAVAILABLE')
  if (!choices.size) return result('NO_MATCH')
  return result('MATCH', [...choices.values()].sort((a,b)=>b.score-a.score || (a.frameId < b.frameId ? -1 : a.frameId > b.frameId ? 1 : 0)).slice(0,3))
}
