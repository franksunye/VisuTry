'use client'

import Image, { type ImageProps } from 'next/image'
import { publicImageLoader, type PublicMediaIndex } from '@/lib/public-image-loader'

// Only a successful production build populates this public, content-addressed index.
const index: PublicMediaIndex = JSON.parse(process.env.NEXT_PUBLIC_MEDIA_INDEX || '{}')

export default function PublicMediaImage({ alt, ...props }: ImageProps) {
  const loader = props.loader ?? (typeof props.src === 'string' && !props.unoptimized
    ? publicImageLoader(index, props.src)
    : undefined)
  return <Image {...props} alt={alt} loader={loader}
    data-public-seo={loader && typeof props.src === 'string' && props.src.startsWith('/images/seo/') ? 'true' : undefined} />
}
