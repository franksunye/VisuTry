'use client'

import { useRef, useState, type CSSProperties } from 'react'
import Image from 'next/image'
import { ArrowRight, Glasses, Heart, Sparkles } from 'lucide-react'
import { publicMerchantImageUrl } from '@/lib/is-loopback-image-url'
import { resolved, type Design, type DesignFrame } from '@/modules/merchant/domain/store-design'
import type { ThemeProps } from './contract'
import '../store/VeyraFont.module.css'
import css from './ThemeStore.module.css'

const washes: Record<string, string> = {
  '#1F4B5A': '#daecee', '#1D4ED8': '#c8ecff', '#6D28D9': '#e9e4fe',
  '#166534': '#d6efdf', '#9A3412': '#ffe8d9', '#334155': '#e3e8ef',
}

type Props = ThemeProps & { compact?: boolean; stylist?: boolean; embedded?: boolean }

export function themeCopy(design: Design, storeName: string, stylist = false): string {
  if (!stylist && !design.body.trim() && design.t !== 'A') {
    return 'Discover the collection and save your favorite frames to compare their shapes and styles.'
  }
  return resolved(design, storeName).body
}

function Product({ frame, onFrame }: { frame: DesignFrame; onFrame?: Props['onFrame'] }) {
  const [failed, setFailed] = useState(false)
  const image = publicMerchantImageUrl(frame.imageUrl)
  const content = <>
    {image && !failed
      ? <Image unoptimized src={image} alt="" width={300} height={200} onError={() => setFailed(true)} />
      : <Glasses className={css.placeholder} aria-label="Image unavailable" />}
    <span><b>{frame.name}</b><small>{frame.shape}</small></span>
  </>

  return onFrame
    ? <button type="button" className={css.product} onClick={() => onFrame(frame.id)}>{content}</button>
    : <div className={css.product}>{content}</div>
}

/** All actions are injected by the host. Neither choosing a theme nor opening
 *  its preview grants access to a demo catalog, AI stylist, or paid try-on. */
export function ThemeStore({
  design, frames, storeName, onStart, onFrame, onCollection, compact = false, stylist = false, embedded = false,
}: Props) {
  const d = resolved(design, storeName)
  const [failedLogo, setFailedLogo] = useState('')
  const [failedHero, setFailedHero] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [view, setView] = useState<'featured' | 'all' | 'saved'>('featured')
  const catalog = useRef<HTMLHeadingElement>(null)
  const ai = stylist && (compact || (!!onStart && frames.length > 0))
  const action = ai ? d.cta : onStart ? 'Try on frames' : 'Explore frames'
  const heading = d.t === 'A' ? 'The signature collection' : d.t === 'C' ? '01 / Eyewear series'
    : ai ? <><Sparkles size={15} aria-hidden /> AI Eyewear Stylist</> : 'Eyewear collection'
  const description = themeCopy(design, storeName, ai)
  const hasFrames = frames.length > 0
  const local = view === 'saved' ? frames.filter(f => favorites.includes(f.id))
    : view === 'featured' ? frames.slice(0, 4) : frames

  function showCollection() {
    if (onCollection) return onCollection()
    setView('all')
    catalog.current?.focus()
  }

  function showSaved() {
    setView(view === 'saved' ? 'featured' : 'saved')
    catalog.current?.focus()
  }

  const style = {
    '--accent': d.ink, '--wash': washes[d.ink] || '#c8ecff',
    '--ink': d.ink === '#1D4ED8' ? '#0d2853' : '#20242d',
    '--focal': d.focus + '%',
  } as CSSProperties
  const Headline = compact ? 'h3' : embedded ? 'h2' : 'h1'

  return (
    <div className={css.frame} data-design-theme={d.t}>
      <div className={[css.shop, css[d.t], compact ? css.compact : ''].join(' ')} style={style}>
        <div className={css.navbar}>
          <span className={css.word}>
            {d.logo && failedLogo !== d.logo
              ? <Image src={d.logo} unoptimized width={170} height={62} alt={d.name} onError={() => setFailedLogo(d.logo)} />
              : <>
                  {d.t === 'B' && <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true" fill="none"
                    stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
                    <path d="M2 7C3 18 9 21 12 12C15 21 21 18 22 7C17 6 14 8 12 12C10 8 7 6 2 7Z" />
                  </svg>}
                  <bdi className={d.name.trim().length > 10 ? css.longword : undefined}>{d.name}</bdi>
                </>}
          </span>
          {!compact && hasFrames && <div className={css.actions}>
            <button type="button" className={css.eyeglasses} onClick={showCollection}>Eyeglasses</button>
            {ai && <button type="button" className={css.ai} onClick={onStart}><Sparkles size={17} aria-hidden /> AI Stylist</button>}
            <button type="button" className={css.icon} onClick={showSaved} aria-pressed={view === 'saved'}
              aria-label="Saved frames" title="Saved frames on this page">
              <Heart aria-hidden fill={frames.some(frame => favorites.includes(frame.id)) ? 'currentColor' : 'none'} />
            </button>
          </div>}
        </div>
        <section className={css.hero}>
          <div className={css.lead}>
            {!compact && <div className={css.kicker}>{heading}</div>}
            <Headline className={[css.headline, css[d.font], d.headline.length > 30 ? css.long : ''].join(' ')}
              data-design-part="headline" dir="auto">{d.headline}</Headline>
            <p data-design-part="body" dir="auto">{description}</p>
            {compact
              ? <span className={css.cta}>{action}</span>
              : hasFrames && <button className={css.cta} type="button" onClick={onStart ?? showCollection}>
                  {action}<ArrowRight size={18} aria-hidden />
                </button>}
          </div>
          {d.hero && failedHero !== d.hero && <div className={css.portrait} data-design-part="hero">
            <Image src={d.hero} alt="" className={css.model} unoptimized width={1536} height={1024}
              loading="eager" onError={() => setFailedHero(d.hero)} />
          </div>}
        </section>
        {!compact && <>
          <div className={css.listing}>
            <h2 tabIndex={-1} ref={catalog}>{view === 'saved' ? 'Saved frames' : view === 'all' ? 'All frames' : 'Explore the collection'}</h2>
            {view !== 'featured'
              ? <button type="button" onClick={() => setView('featured')}>Back to picks <ArrowRight size={16} aria-hidden /></button>
              : (onCollection || frames.length > 4) && hasFrames && <button type="button" onClick={showCollection}>
                  View all <ArrowRight size={16} aria-hidden />
                </button>}
          </div>
          {view === 'saved' && <p className={css.note} role="status">
            {local.length ? 'Saved for this visit only.' : 'Select the heart on a frame to save it for this visit.'}
          </p>}
          {!hasFrames && <p className={css.note}>No frames available yet.</p>}
          <div className={css.products}>
            {local.map(frame => {
              const saved = favorites.includes(frame.id)
              return <article key={frame.id}>
                <button type="button" className={css.icon} aria-pressed={saved}
                  aria-label={'Save ' + frame.name + ' for this visit'}
                  onClick={() => {
                    setFavorites(ids => ids.includes(frame.id) ? ids.filter(id => id !== frame.id) : [...ids, frame.id])
                    if (view === 'saved') catalog.current?.focus()
                  }}>
                  <Heart aria-hidden />
                </button>
                <Product key={frame.imageUrl} frame={frame} onFrame={onFrame} />
              </article>
            })}
          </div>
        </>}
      </div>
    </div>
  )
}
