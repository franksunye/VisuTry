import { isStoreCampaignExperienceSlug, isStoreCampaignMerchantSlug } from './public-edge-contract'

export const MERCHANT_CATALOG_PREFIX = '/api/store/merchants/'
export const MERCHANT_CATALOG_FILL = 'x-visutry-catalog-fill'
export const MERCHANT_CATALOG_KEY = 'x-visutry-catalog-key'
export const MERCHANT_CATALOG_UNTIL = 'x-visutry-catalog-until'
export const MERCHANT_CATALOG_TTL_SECONDS = 60

// The canonical identity covers all inputs to getPublicMerchantProfile. Never
// reuse the glasses-list cache key, which deliberately ignores query strings.
export function publicCatalogVariant(slug: string, query: URLSearchParams) {
  if (!isStoreCampaignMerchantSlug(slug)) return null
  for (const key of query.keys()) {
    if (key !== 'experienceSlug' && key !== 'includeCatalogFrames') return null
    if (query.getAll(key).length !== 1) return null
  }
  const campaign = query.get('experienceSlug')
  if (campaign !== null && !isStoreCampaignExperienceSlug(campaign)) return null
  const include = query.get('includeCatalogFrames')
  if (include !== null && include !== '1') return null
  const params = new URLSearchParams()
  if (campaign) params.set('experienceSlug', campaign)
  if (include) params.set('includeCatalogFrames', include)
  return {
    slug, campaign, full: include === '1',
    key: `v1/${slug}/${campaign ?? ''}/${include ?? '0'}`,
    path: MERCHANT_CATALOG_PREFIX + slug + (params.toString() ? '?' + params.toString() : ''),
  }
}
