import { NearbyImage } from '@/components/seo/NearbyImage'
import { ShopperImage } from './ShopperImage'

interface StoreMarketingVisualProps {
  src: string
  alt: string
  aspectClass?: string
  priority?: boolean
}

export function StoreMarketingVisual({ src, alt, aspectClass = 'aspect-[4/3]', priority }: StoreMarketingVisualProps) {
  const visual = (
    <ShopperImage src={src} alt={alt} sizes="(max-width: 1024px) 100vw, 52vw" className="object-contain" priority={priority} />
  )
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl shadow-blue-950/5 ${aspectClass}`}>
      {priority ? visual : <NearbyImage>{visual}</NearbyImage>}
    </div>
  )
}
