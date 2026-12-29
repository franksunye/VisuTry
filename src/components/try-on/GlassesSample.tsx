'use client'

import { useState } from 'react'
import { useSampleReady } from '@/components/consumer/useSampleReady'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { ArrowLeftRight, Info } from 'lucide-react'
import { GrowthFunnelLink } from '@/components/analytics/GrowthFunnelLink'
import { TryOnStartLink } from './TryOnStartLink'
import s from './GlassesSample.module.css'

const samples = [
  { name: 'Gold', crop: 'wire', photo: 'wire', description: 'thin gold' },
  { name: 'Tortoise', crop: 'amber', photo: 'amber', description: 'tortoiseshell square' },
  { name: 'Rose', crop: 'pink', photo: 'rose', description: 'rose cat-eye' },
]

export function GlassesHandoff() {
  const params = useSearchParams()
  const direct = params.get('source') === 'free-face-shape-detector'
  return <GlassesSample direct={direct} handoff={direct && params.has('photoHandoff')} />
}

// A local visual example only. Never pass a sample as the shopper's upload or preset.
export function GlassesSample({ direct = false, handoff = false }: { direct?: boolean; handoff?: boolean }) {
  const ready = useSampleReady()
  const [frame, setFrame] = useState(samples[0])
  const [original, setOriginal] = useState(false)
  return (
    <section className={s.studio} aria-label="Virtual try-on">
      <div className={s.intro}>
        <p className="vt-k">{direct ? 'From your free check' : 'Virtual try-on'}</p>
        <h1>{direct ? 'Try your own pair.' : 'Bring your own frame.'}</h1>
        <p>{handoff
          ? 'Sign in to continue with your photo if it’s still on this device. Add a clear picture of your glasses.'
          : 'Upload a selfie and a front view of the glasses after signing in. A store screenshot works too.'}</p>
      </div>
      <figure className={s.result} aria-label="Sample try-on">
        <Image src={`/assets/consumer15/${original ? 'self' : frame.photo}.webp`}
          alt={original ? 'Sample portrait without glasses' : `Sample portrait in ${frame.description} glasses`}
          width={768} height={768} priority unoptimized />
        <figcaption aria-live="polite">{original ? 'Original' : `Sample · ${frame.name}`}</figcaption>
        <button type="button" disabled={!ready} onClick={() => setOriginal(!original)}>
          <ArrowLeftRight size={16} />{original ? 'Show preview' : 'Show original'}
        </button>
      </figure>
      <div className={s.choices}>
        <p>Try a sample frame <span>Free preview</span></p>
        <div className={s.frames} role="group" aria-label="Sample frames">
          {samples.map(item => (
            <button type="button" disabled={!ready} key={item.photo} aria-pressed={!original && item === frame}
              onClick={() => { setFrame(item); setOriginal(false) }}>
              <span aria-hidden="true" className={`vt-product vt-${item.crop}-frame`} />
              {item.name}
            </button>
          ))}
        </div>
        <div className="vt-ctas">
          <TryOnStartLink locale="en" type="glasses" label="Sign in to try on" className="vt-pill" prefetch={false} />
          <GrowthFunnelLink href="/en/try-on/glasses/compare" prefetch={false} sourcePage="/try-on/glasses"
            destination="frame-compare" ctaLocation="try-on-landing" queryCluster="virtual-glasses-try-on"
            contentCluster="search-tool" productPath="frame_compare" className={s.compare}>
            {direct ? 'Compare presets' : 'Compare frames'}
          </GrowthFunnelLink>
        </div>
        <small><Info size={15} />Each successful preview on your photo uses 1 credit.</small>
      </div>
    </section>
  )
}
