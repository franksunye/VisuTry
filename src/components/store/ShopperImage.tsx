'use client'

import Image from '@/components/seo/PublicMediaImage'
import { Glasses } from 'lucide-react'
import { merchantImagePath } from '@/modules/store/application/public-image-contract'
import { useState } from 'react'
import { publicMerchantImageUrl, shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'

type Props = {
  src: string | null | undefined
  alt: string
  sizes: string
  publicImagePage?: string
  priority?: boolean
  className?: string
}

export function ShopperImage({ src, alt, sizes, priority, className, publicImagePage }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  const image = publicMerchantImageUrl(src)
  if (!image || failed === image) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-slate-50 text-slate-400" aria-hidden="true">
        <Glasses className="h-1/3 max-h-16 w-auto" />
      </span>
    )
  }
  return (
    <Image src={image} alt={alt} fill sizes={sizes} priority={priority}
      data-store-media={publicImagePage ? encodeURIComponent(image) : undefined}
      loader={publicImagePage ? ({ width }) => merchantImagePath(publicImagePage, image, width) : undefined}
      className={className ?? 'object-contain p-5'}
      unoptimized={shouldBypassMerchantImageOptimization(image)}
      onError={() => setFailed(image)} />
  )
}
