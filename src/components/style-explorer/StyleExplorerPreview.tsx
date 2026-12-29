'use client'

import { useState } from 'react'
import { useSampleReady } from '@/components/consumer/useSampleReady'
import { ArrowRight, RefreshCw } from 'lucide-react'
import Link from '@/components/layout/PublicLink'
import Image from '@/components/seo/PublicMediaImage'
import { getTopPickPresetById } from '@/config/glasses-presets'
import { selectStyleExplorerFrames } from '@/lib/style-explorer/frame-selector'
import css from './StyleExplorerPreview.module.css'

// These editorial examples show a single portrait. They are independent of
// the live catalogue below, which can change without new model photography.
const portraits = [
  { label: 'Rose', photo: 'rose', alt: 'Sample model wearing pink cat-eye frames' },
  { label: 'Gold', photo: 'wire', alt: 'Sample model wearing thin gold frames' },
  { label: 'Amber', photo: 'amber', alt: 'Sample model wearing tortoiseshell frames' },
  { label: 'Noir', photo: 'noir', alt: 'Sample model wearing black round frames' },
]

const directions = [
  { label: 'Minimal at work', styleIntent: 'minimal', occasion: 'work', category: 'optical' },
  { label: 'Everyday classic', styleIntent: 'classic', occasion: 'everyday', category: 'optical' },
  { label: 'Bold weekend', styleIntent: 'bold', occasion: 'weekend', category: 'all' },
  { label: 'Vacation sun', styleIntent: 'vacation', occasion: 'outdoor', category: 'sunglasses' },
] as const

function pick(direction: (typeof directions)[number], exclusionIds: string[] = []) {
  return selectStyleExplorerFrames({ ...direction, exclusionIds, limit: 4 }).map(({ presetId }) => presetId)
}

function Portrait({ ready }: { ready: boolean }) {
  const [selected, setSelected] = useState(portraits[0])
  const [original, setOriginal] = useState(false)
  return (
    <figure className={css.portrait}>
      <Image
        src={`/assets/consumer15/${original ? 'self' : selected.photo}.webp`}
        alt={original ? 'Sample portrait without glasses' : selected.alt}
        unoptimized
        priority
        width={768}
        height={768}
      />
      <button className={css.original} type="button" disabled={!ready} onClick={() => setOriginal(value => !value)}>
        {original ? 'Show frames' : 'Show original'}
      </button>
      <div role="group" aria-label="Compare sample looks" className={css.switch}>
        {portraits.map(item => (
          <button
            key={item.photo}
            type="button" disabled={!ready}
            aria-pressed={!original && item === selected}
            onClick={() => {
              setOriginal(false)
              setSelected(item)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <figcaption>Sample portrait</figcaption>
    </figure>
  )
}

export function StyleExplorerPreview({ signInHref }: { signInHref: string }) {
  const ready = useSampleReady()
  const [direction, setDirection] = useState<(typeof directions)[number]>(directions[0])
  const [ids, setIds] = useState(() => pick(direction))
  return (
    <main className={css.preview}>
      <section className={css.hero}>
        <div className={css.intro}>
          <span className="vt-k">Style Explorer</span>
          <h1>Find a <em>different mood.</em></h1>
          <p>Choose a style and an occasion. Review four recommended frames, then see all four on your own photo.</p>
          <div className={css.actions}>
            <Link href={signInHref} className="vt-pill">Sign in to explore <ArrowRight size={18} aria-hidden /></Link>
            <Link href="/en/pricing" className="vt-text">View pricing</Link>
          </div>
          <small>Generating four looks requires 4 credits.</small>
        </div>
        <Portrait ready={ready} />
      </section>
      <section className={css.edit} aria-labelledby="style-edit">
        <span className="vt-k">Free preview</span>
        <h2 id="style-edit">Choose a direction</h2>
        <p>Switch styles to see how the recommendations change. No photo or credits needed.</p>
        <div className={css.choices} role="group" aria-label="Sample style and occasion">
          {directions.map(option => (
            <button
              type="button" disabled={!ready}
              key={option.styleIntent}
              aria-pressed={option === direction}
              onClick={() => {
                setDirection(option)
                setIds(pick(option))
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className={css.heading}>
          <h3>Recommended frames</h3>
          <button type="button" disabled={!ready} onClick={() => setIds(pick(direction, ids))}>
            Refresh <RefreshCw size={16} aria-hidden />
          </button>
        </div>
        <ul className={css.frames} aria-live="polite" aria-atomic="true" aria-label="Recommended frames">
          {ids.map(id => {
            const preset = getTopPickPresetById(id)
            if (!preset) return null
            return (
              <li key={id}>
                <div>
                  <Image src={`/${preset.assetPath}`} alt="" width={420} height={254} sizes="(max-width: 760px) 45vw, 22vw" />
                </div>
                <strong>{preset.name}</strong>
                <span>{preset.category === 'optical' ? 'Optical' : 'Sunglasses'}</span>
              </li>
            )
          })}
        </ul>
        <div className={css.end}>
          <div>
            <h2>Make it yours</h2>
            <p>Sign in to set your preferences and swap frames before generating. Download or share your looks from History.</p>
          </div>
          <div className={css.actions}>
            <Link href={signInHref} className="vt-pill">Open Style Explorer <ArrowRight size={18} aria-hidden /></Link>
            <Link href="/en/face-shape-detector" className="vt-text">Free face check</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
