'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { ArrowUpRight, ArrowDown, ArrowRight, Pencil, Sparkles } from 'lucide-react'
import { baseDesign, resolved, themes, type ThemeId } from '@/modules/merchant/domain/store-design'
import { BusinessTrackedCtaLink } from './BusinessTrackedCtaLink'
import '../store/VeyraFont.module.css'
import css from './BrandPreview.module.css'

const demo = '/en/store/visutry-demo-optical'
const options: ThemeId[] = ['A', 'B', 'C']

/** No form, URL state, storage or merchant session. The demo opens independently. */
export function BrandPreview() {
  const [theme, select] = useState<ThemeId>('B')
  const [name, edit] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const d = resolved({ ...baseDesign(theme), name }, 'veyra')
  return (
    <section className={css.section} aria-label="AI eyewear shopping experiences for your store">
      <div className={css.wrap}>
        <div className={css.pitch}>
          <p className={css.label}>AI Eyewear Stylist</p>
          <h1>
            Your frames.
            <br />
            <em>Their next pair.</em>
          </h1>
          <p>
            Help shoppers choose from your collection with personal recommendations, virtual try-on and
            side-by-side comparisons.
          </p>
          <div className={css.actions}>
            <a href={demo} target="_blank" rel="noopener noreferrer" className={css.pill}>
              Visit demo store <ArrowUpRight size={18} />
            </a>
            <button type="button" onClick={() => input.current?.focus()}>
              Add your brand <ArrowDown size={15} />
            </button>
          </div>
          <small>VEYRA demo · Sample frames · Prepared try-ons</small>
        </div>
        <div className={css.card} data-brand-preview={theme}>
          <div className={css.top}>
            <bdi
              className={css[d.font]}
              data-private="true"
              data-clarity-mask="true"
              style={{
                color: d.ink,
                ...(d.name.length > 10
                  ? { fontSize: 'clamp(14px, ' + Math.min(4.6, 88 / d.name.length) + 'cqw, 26px)' }
                  : {}),
              }}
            >
              {d.name}
            </bdi>
            <a href={demo + '?stylist=1'} target="_blank" rel="noopener noreferrer">
              <Sparkles size={17} /> AI Stylist
            </a>
          </div>
          <div className={css.photo}>
            <Image unoptimized priority src={d.hero} alt="" width={1536} height={1024} />
            <div>
              <h2 className={css[d.font]}>{theme === 'B' ? 'Find your pair.' : d.headline}</h2>
              <a className={css.pill} href={demo + '?stylist=1'} target="_blank" rel="noopener noreferrer">
                Try the stylist <ArrowRight size={17} />
              </a>
            </div>
          </div>
          <div className={css.tools}>
            <label>
              Your store name
              <span>
                <input
                  data-private="true"
                  data-clarity-mask="true"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={28}
                  value={name}
                  onChange={(e) => edit(e.target.value)}
                  ref={input}
                  placeholder="VEYRA"
                />
                <Pencil size={15} />
              </span>
            </label>
            <fieldset>
              <legend>Storefront style</legend>
              <div>
                {options.map((k) => (
                  <button key={k} type="button" aria-pressed={k === theme} onClick={() => select(k)}>
                    <i style={{ background: themes[k].ink }} />
                    {themes[k].name}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <small>Preview only. Your store name stays on this device.</small>
        </div>
        <div className={css.foot}>
          <div>
            <h2>AI eyewear shopping experiences for your store.</h2>
            <p>Start free with your own frames in a private preview. Customer photo try-on requires an eligible paid plan.</p>
          </div>
          <div className={css.actions}>
            <a href="/en/business/store">Explore Store</a>
            <BusinessTrackedCtaLink
              href="/en/merchant?commercialIntent=FREE"
              locale="en"
              ctaLocation="hero_primary"
              intentType="self_service_start"
              className={css.pill}
            >
              Start Free <ArrowUpRight size={18} />
            </BusinessTrackedCtaLink>
          </div>
        </div>
      </div>
    </section>
  )
}
