'use client'

import { useState } from 'react'
import { useSampleReady } from '@/components/consumer/useSampleReady'
import { ArrowRight, Check, Plus } from 'lucide-react'
import Image from '@/components/seo/PublicMediaImage'
import Link from '@/components/layout/PublicLink'
import s from './CompareSample.module.css'

// Prepared editorial examples. They never stand in for preset IDs or enter the paid batch.
const looks = [
  { photo: 'amber', shape: 'Soft square', color: 'warm tortoise', crop: 'amber' },
  { photo: 'noir', shape: 'Round', color: 'black', crop: 'hero' },
  { photo: 'wire', shape: 'Fine metal', color: 'pale gold', crop: 'wire' },
  { photo: 'rose', shape: 'Cat-eye', color: 'crystal pink', crop: 'pink' },
]

export function CompareSample({ startHref, presetCount }: { startHref: string; presetCount: number }) {
  const ready = useSampleReady()
  const [selected, setSelected] = useState(() => looks.map(look => look.photo))
  const count = selected.length

  return (
    <section className={s.stage} aria-labelledby="compare-title">
      <div className={s.intro}>
        <p className="vt-k">Frame Compare</p>
        <h1 id="compare-title">One photo.<br />Four looks.</h1>
        <p className={s.description}>
          Compare up to four of our {presetCount} built‑in styles side by side on your own photo.
        </p>
        <p id="compare-hint" className={s.hint}><strong>Free sample</strong> · Tap to add or remove a pair.</p>
      </div>
      <div className={s.board} role="group" aria-label="Free sample comparison">
        {looks.map(({ photo, shape, color, crop }) => {
          const on = selected.includes(photo)
          return (
            <button
              key={photo}
              type="button" disabled={!ready}
              aria-label={shape}
              aria-pressed={on}
              aria-describedby="compare-hint"
              onClick={() => setSelected(current => current.includes(photo)
                ? current.filter(id => id !== photo)
                : [...current, photo])}
            >
              <Image
                src={`/assets/consumer15/${on ? photo : 'self'}.webp`}
                staticOnly
                alt={on ? `Sample portrait wearing ${color} ${shape.toLowerCase()} glasses` : 'Original sample without glasses'}
                width={768}
                height={768}
                sizes="(max-width: 760px) 44vw, (max-width: 1600px) 21vw, 336px"
                priority={photo === 'amber'}
              />
              <span className={s.marker}>{on ? <Check size={17} /> : <Plus size={17} />}</span>
              <span className={s.caption}>
                <span className={`vt-product vt-${crop}-frame`} aria-hidden="true" />
                {shape}
              </span>
            </button>
          )
        })}
      </div>
      <div className={s.actions}>
        <p className={s.estimate} aria-live="polite" aria-atomic="true">
          {count} of 4 selected
          <span>{count ? `On your photo: ${count} ${count === 1 ? 'credit' : 'credits'}` : 'Select a sample frame'}</span>
        </p>
        <div className="vt-ctas">
          <Link href={startHref} className="vt-pill">Compare on my photo <ArrowRight size={18} /></Link>
          <Link href="/en/pricing" className={s.pricing}>View pricing</Link>
        </div>
        <p>Sample picks stay here. Sign in to choose your own frames. Each successful preview uses 1&nbsp;credit.</p>
      </div>
    </section>
  )
}
