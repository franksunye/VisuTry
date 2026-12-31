import type { ReactNode } from 'react'
import Link from 'next/link'
import { offerComparePhoto, type ComparePhoto } from '@/lib/compare-photo'

export function ComparePhotoLink({ locale, photo, className, children }: {
  locale: string
  photo?: ComparePhoto
  className: string
  children: ReactNode
}) {
  return (
    <Link
      href={`/${locale}/try-on/glasses/compare${photo ? '#from-try-on' : ''}`}
      className={className}
      onClick={event => {
        if (photo && !event.defaultPrevented && event.button === 0 &&
          !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          offerComparePhoto(photo)
        }
      }}
    >
      {children}
    </Link>
  )
}
