'use client'

import Image from '@/components/seo/PublicMediaImage'
import { useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Heart, Menu, Plus, Search, X } from 'lucide-react'
import { shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'
import type { PublicDiscoveryFrame } from '@/modules/store/application/get-public-experience-discovery'
import styles from './VeyraStore.module.css'

type Frame = Pick<PublicDiscoveryFrame, 'id' | 'name' | 'shape' | 'material' | 'widthClass' | 'color' | 'brand'> & { imageUrl: string }
const stylistUrl = '/en/store/visutry-demo-optical?stylist=1'
const featured = ['round', 'rectangle', 'oval', 'browline']

function Spark() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M10 1Q10.8 12 21 13Q11 14 10 24Q9 14 0 13Q9 12 10 1M19 0Q19 5 24 5Q19 5 19 10Q19 5 14 5Q19 5 19 0" />
    </svg>
  )
}

function FrameImage({ frame }: { frame: Frame }) {
  return <Image src={frame.imageUrl} alt="" width={300} height={200}
    unoptimized={shouldBypassMerchantImageOptimization(frame.imageUrl)} />
}

export function VeyraCollection({ frames, account }: { frames: Frame[]; account?: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [savedOnly, setSavedOnly] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const catalog = useRef<HTMLHeadingElement>(null)
  const shown = frames.filter(frame =>
    (!savedOnly || favorites.includes(frame.id)) &&
    [frame.name, frame.shape, frame.material, frame.color].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const showCollection = (filter = '', onlySaved = false, focusSearch = false) => {
    setQuery(filter)
    setSavedOnly(onlySaved)
    setMenuOpen(false)
    const target = focusSearch ? search.current : catalog.current
    target?.focus({ preventScroll: true })
    target?.scrollIntoView?.({ block: 'start' })
  }

  return (
    <div className={styles.store}>
      <div className={styles.band}>Demo store &nbsp; · &nbsp; Not for sale &nbsp; · &nbsp; Pre-made try-ons</div>
      <header className={styles.header} onKeyDown={event => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          menuButton.current?.focus()
        }
      }} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false)
      }}>
        <button type="button" className={styles.menu} ref={menuButton} aria-label="Store menu"
          aria-expanded={menuOpen} aria-controls="veyra-nav" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X /> : <Menu />}
        </button>
        <strong className={styles.logo}>
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
            <path d="M1 7c.5 10 9 14 11 5 2 9 10.5 5 11-5C19 6 15 7 12 12 9 7 5 6 1 7Z" />
          </svg>
          veyra
        </strong>
        <nav id="veyra-nav" aria-label="Eyewear" className={styles.nav} data-open={menuOpen}>
          <a href="#featured-frames" onClick={() => showCollection()}>Eyeglasses</a>
          <a href="#veyra-shapes" onClick={() => setMenuOpen(false)}>Shop by shape</a>
          <a href={stylistUrl} data-demo-stylist="true" onClick={() => setMenuOpen(false)}><Spark /> AI Stylist</a>
          <button type="button" className={styles.mobileSearch} onClick={() => showCollection('', false, true)}>Search frames</button>
        </nav>
        <div className={styles.tools}>
          <button type="button" aria-label="Search frames" onClick={() => showCollection('', false, true)}><Search /></button>
          <button type="button" aria-label={'Saved frames (' + favorites.length + ')'} onClick={() => showCollection('', true)}>
            <Heart fill={favorites.length ? 'currentColor' : 'none'} />
          </button>
        </div>
      </header>
      <section data-testid="demo-optical-hero" aria-labelledby="demo-optical-heading" className={styles.hero}>
        <div className={styles.photo}>
          <Image src="/assets/demo/veyra-hero.webp" fill staticOnly priority sizes="(max-width: 760px) 100vw, (max-width: 1440px) 55vw, 800px"
            alt="Two models wearing black rectangular and round glasses" />
          <div className={styles.tags}>
            {['VT Lane', 'VT Rowan'].map(name => frames.some(frame => frame.name === name) && (
              <button type="button" key={name} onClick={() => showCollection(name)}>
                <Plus size={18} aria-hidden="true" />{name.slice(3)}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.lead}>
          <h1 id="demo-optical-heading">Which pair<br /><span>feels like you?
            <svg viewBox="0 0 360 17" aria-hidden="true"><path d="M3 14Q180 -7 357 11" stroke="#ffc630" fill="none" strokeWidth="7" strokeLinecap="round" /></svg>
          </span></h1>
          <p>Answer two questions. Our AI stylist will suggest<br /> frames and show you how they compare.</p>
          <div className={styles.actions}>
            <a href={stylistUrl} data-demo-stylist="true"><Spark /> Find my frames</a>
            <a href="#featured-frames" onClick={() => showCollection()}>Browse all</a>
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="veyra-shapes">
        <div className={styles.title}>
          <h2 id="veyra-shapes" tabIndex={-1}>Explore by shape</h2>
          <button type="button" onClick={() => showCollection()}>View all frames <ArrowRight aria-hidden="true" /></button>
        </div>
        <div className={styles.shapes}>
          {featured.map(shape => {
            const frame = frames.find(item => item.shape === shape)
            return frame ? (
              <button key={shape} type="button" onClick={() => showCollection(shape)}>
                <FrameImage frame={frame} />{shape[0].toUpperCase() + shape.slice(1)}
              </button>
            ) : null
          })}
        </div>
      </section>
      <section className={styles.section} aria-labelledby="featured-frames">
        <div className={styles.title}>
          <h2 id="featured-frames" ref={catalog} tabIndex={-1}>{savedOnly ? 'Saved frames' : 'Explore the collection'}</h2>
          {account}
        </div>
        <div className={styles.search}>
          <Search aria-hidden="true" size={20} />
          <input ref={search} type="search" value={query} placeholder="Search name, shape or color"
            aria-label="Search the collection" onChange={event => setQuery(event.target.value)} />
          {(query || savedOnly) && <button type="button" onClick={() => showCollection()}>Show all</button>}
        </div>
        <p role="status">{savedOnly && !favorites.length
          ? 'No favorites yet. Tap a heart to save frames for this visit.'
          : !shown.length ? 'No matching frames. Try a different shape or color.'
            : shown.length + (shown.length === 1 ? ' sample frame' : ' sample frames') + ' · Not available for purchase'}</p>
        <ul className={styles.grid}>
          {shown.map(frame => {
            const saved = favorites.includes(frame.id)
            return (
              <li key={frame.id}>
                <article>
                  <div className={styles.thumb}>
                    <FrameImage frame={frame} />
                    <button type="button" aria-label={'Save ' + frame.name} aria-pressed={saved}
                      onClick={() => setFavorites(ids => saved ? ids.filter(id => id !== frame.id) : [...ids, frame.id])}>
                      <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <h3>{frame.name}</h3>
                  <details>
                    <summary>{[frame.shape, frame.color].filter(Boolean).join(' · ') || 'Frame details'}</summary>
                    <p>{frame.brand || 'VisuTry Demo Optical'}</p>
                    {frame.material && <p>Material: {frame.material}</p>}
                    {frame.widthClass && <p>Width: {frame.widthClass}</p>}
                  </details>
                  {['VT Rowan', 'VT Lane'].includes(frame.name) &&
                    <a href={stylistUrl} data-demo-stylist="true"><Spark /> Compare with stylist</a>}
                </article>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
