import type { ReactNode } from 'react'
import { publicMerchantImageUrl } from '@/lib/is-loopback-image-url'
import type { PublicExperienceDiscovery, PublicDiscoveryFrame } from '@/modules/store/application/get-public-experience-discovery'
import { VeyraCollection } from './VeyraCollection'

export function canShowDemoOpticalHero({ merchant, experience }: PublicExperienceDiscovery, locale: string) {
  return locale === 'en' && experience.type === 'STORE' && experience.status === 'ACTIVE'
    && merchant.slug === 'visutry-demo-optical' && merchant.isCanonicalVisuTryDemo === true
    && merchant.generativeTryOnAvailable === true
}

// Only the first-party, non-sale demo gets this storefront. Keep merchant URLs,
// account state and the try-on runtime out of the client-side catalog model.
export function DemoOpticalHero({ frames, account }: { frames: PublicDiscoveryFrame[]; account?: ReactNode }) {
  const collection = frames.flatMap(frame => {
    const imageUrl = publicMerchantImageUrl(frame.imageUrl)
    if (!imageUrl) return []
    return [{
      id: frame.id ?? frame.name,
      name: frame.name,
      shape: frame.shape?.trim().toLowerCase() || '',
      imageUrl,
      material: frame.material,
      color: frame.color?.replace(/ appearance$/, '') ?? null,
      widthClass: frame.widthClass,
      brand: frame.brand,
    }]
  })

  return <VeyraCollection frames={collection} account={account} />
}
