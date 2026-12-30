'use client'

import Image, { type ImageProps } from 'next/image'
import { publicImageLoader, type PublicMediaIndex } from '@/lib/public-image-loader'

// Only a successful production build populates this public, content-addressed index.
const index: PublicMediaIndex = JSON.parse(process.env.NEXT_PUBLIC_MEDIA_INDEX || '{}')

export function staticImageUrl(src: string, width: number) {
  return publicImageLoader(index, src)?.({ width }) ?? src
}

export default function PublicMediaImage({ alt, staticOnly = false, ...props }: ImageProps & { staticOnly?: boolean }) {
  const loader = props.loader ?? (typeof props.src === 'string' && !props.unoptimized
    // Consumer 1.5 variants are opt-in. Keep the existing loader on other surfaces.
    && (staticOnly || !props.src.startsWith('/assets/consumer15/'))
    ? publicImageLoader(index, props.src)
    : undefined)
  return <Image {...props} alt={alt} loader={loader} unoptimized={staticOnly && !loader ? true : props.unoptimized}
    data-public-seo={loader && typeof props.src === 'string' && props.src.startsWith('/images/seo/') ? 'true' : undefined} />
}
