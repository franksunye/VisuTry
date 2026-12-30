'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import styles from './NearbyImage.module.css'

// Only for supporting pictures. Keep the real img, srcset and alt in the
// server HTML and reserve its space even before hydration.
export function NearbyImage({ children, ratio, detector = false }: {
  children: ReactNode
  ratio?: string
  detector?: boolean
}) {
  const slot = useRef<HTMLSpanElement>(null)
  const [phase, setPhase] = useState<'initial' | 'observing' | 'ready'>('initial')
  useEffect(() => {
    if (!slot.current || typeof IntersectionObserver === 'undefined') {
      setPhase('ready')
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect()
        setPhase('ready')
      }
    }, { rootMargin: '460px 0px' })
    observer.observe(slot.current)
    setPhase('observing')
    return () => observer.disconnect()
  }, [])

  return (
    <span ref={slot} data-phase={phase} className={phase === 'ready' ? 'contents' : styles.pending}
      style={ratio ? { aspectRatio: ratio } : { height: '100%' }} data-detector={detector || undefined}>
      {children}
    </span>
  )
}
