'use client'

import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Glasses, Plus, ScanFace, ShieldCheck, Sparkles, X } from 'lucide-react'
import Link from '@/components/layout/PublicLink'
import Image, { staticImageUrl } from '@/components/seo/PublicMediaImage'

const looks = [
  {
    image: 'hero',
    title: 'Off-duty classics',
    style: 'Glossy black round',
    note: 'The dark rim draws a clean line around your eyes. A round lens softens the outline.',
  },
  {
    image: 'pink',
    title: 'A lighter touch',
    style: 'Crystal pink cat-eye',
    note: 'A translucent rim keeps the focus on your eyes. The lifted corners still give the frame definition.',
  },
  {
    image: 'sun',
    title: 'Sharp in the sun',
    style: 'Tortoise cat-eye',
    note: 'A lifted brow and warm tortoise pattern add contrast. Try a finer rim if you prefer less emphasis.',
  },
]
// The shelf uses the four approved editorial crops. They're illustrations,
// not purchasable SKUs or selections in the separate comparison tool.
const shapes = [
  {
    title: 'Soft square',
    style: 'Warm tortoise',
    image: 'amber',
    note: 'The straighter brow gives your eyes definition. The softened corners keep the frame from looking too angular.',
  },
  { ...looks[0], title: 'Round' },
  {
    title: 'Fine metal',
    style: 'Pale gold',
    image: 'wire',
    note: 'A slender gold rim leaves your expression in focus. Choose a deeper lens if you want a little more presence.',
  },
  { ...looks[1], title: 'Cat-eye' },
]

const advice = [
  [
    'Something subtle for work',
    'Try a thin rim or a translucent frame. Both leave more of your face visible. A fine metal brow adds a sharper line.',
    'wire',
  ],
  [
    'A confident first impression',
    'A dark, rounded rim frames your eyes without a severe corner. Switch to tortoise for a warmer contrast.',
    'hero',
  ],
  [
    'A playful change',
    'Look for a lifted outer corner. A tinted clear frame adds colour without the weight of solid black.',
    'pink',
  ],
]
// Backgrounds keep the existing cover crop and overlays. Reuse the first
// hero URL in the third card so it is downloaded only once.
const slots = {
  // Desktop, desktop HiDPI, mobile, mobile HiDPI
  hero: [1080, 1200, 640, 1200],
  wide: [640, 828, 640, 1080],
  small: [640, 828, 384, 640],
  pair: [384, 768, 256, 640],
} as const

function background(name: string, slot: keyof typeof slots) {
  const src = '/assets/consumer15/' + name + '.webp'
  const url = (width: number) => 'url(' + staticImageUrl(src, width) + ')'
  const [desktop, retina, mobile, mobileRetina] = slots[slot]
  return {
    '--vt-photo': url(desktop),
    '--vt-photo-hd': url(retina),
    '--vt-photo-mobile': url(mobile),
    '--vt-photo-mobile-hd': url(mobileRetina),
  } as CSSProperties
}

const trial = '/en/try-on/glasses'
const detector = '/en/face-shape-detector'

interface HomeProps {
  stylist: boolean
  frames: { name: string; assetPath: string }[]
}

export function ConsumerHome({ stylist, frames }: HomeProps) {
  const pair = useRef<HTMLElement>(null)
  const [pairNearby, setPairNearby] = useState(false)
  useEffect(() => {
    if (!pair.current || typeof IntersectionObserver === 'undefined') {
      setPairNearby(true)
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setPairNearby(true)
        observer.disconnect()
      }
    }, { rootMargin: '240px 0px' })
    observer.observe(pair.current)
    return () => observer.disconnect()
  }, [])
  const [browse, setBrowse] = useState(false)
  const rangeToggle = useRef<HTMLButtonElement>(null)
  const [sample, setSample] = useState(0)
  const [look, setLook] = useState<(typeof looks)[number] | null>(null)
  const [original, setOriginal] = useState<string | null>(null)
  const [choice, setChoice] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  function open(item: (typeof looks)[number] | null) {
    setLook(item)
    dialog.current?.showModal()
  }
  return (
    <div className="vt-home">
      <div className="vt-hero">
        <div className="vt-intro">
          <span className="vt-k">Virtual glasses try-on</span>
          <h1>
            See yourself
            <br />
            in a <span>new pair.</span>
          </h1>
          <p>Check your face shape for free or try on glasses from any store with a selfie.</p>
          <div className="vt-ctas">
            <Link href={detector} className="vt-pill">
              Free face check <ScanFace size={18} />
            </Link>
            <Link href={trial} className="vt-pill vt-line">
              Try on glasses <Glasses size={18} />
            </Link>
          </div>
          <small>
            <ShieldCheck size={16} />
            No sign-in needed for the face check
          </small>
        </div>
        <div className="vt-model" style={background(looks[sample].image, 'hero')}>
          <div className="vt-picker" role="group" aria-label="Preview editorial looks">
            {looks.map(({ style, image }, i) => (
              <button
                type="button"
                key={image}
                aria-pressed={sample === i}
                aria-label={style}
                onClick={() => setSample(i)}
              >
                <span className={'vt-' + image + '-frame'} />
              </button>
            ))}
            <Link href={trial} aria-label="Try your own frame">
              <Plus />
            </Link>
          </div>
        </div>
      </div>
      {stylist && (
        <button className="vt-beta" type="button" onClick={() => open(null)}>
          <Sparkles size={15} /> Curious about AI Eyewear Stylist? <b>Beta</b>
          <ArrowUpRight size={16} />
        </button>
      )}
      <section id="frame-edit" className="vt-edit">
        <div>
          <h2>
            The Frame <i>Edit</i>
          </h2>
          <Link href="/en/style-explorer">
            Explore looks <ArrowRight size={18} />
          </Link>
        </div>
        <div className="vt-grid">
          {[2, 1, 0].map((index, number) => {
            const item = looks[index]
            const slot = index === 0 ? 'hero' : index === 2 ? 'wide' : 'small'
            return (
              <button type="button" key={item.image} onClick={() => open(item)}>
                <span style={background(item.image, slot)}>0{number + 1}</span>
                <ArrowUpRight />
                <strong>{item.title}</strong>
                <small>{item.style}</small>
              </button>
            )
          })}
        </div>
      </section>
      <section ref={pair} className="vt-duet" data-deferred={!pairNearby || undefined}>
        <div>
          {[
            ['amber', 'Amber'],
            ['wire', 'Muse'],
          ].map(([img, name]) => (
            <button
              key={img}
              type="button"
              className="vt-sample"
              style={background(original === img ? 'self' : img, 'pair')}
              aria-label={`Show original without ${name} frames`}
              aria-pressed={original === img}
              onClick={() => setOriginal(original === img ? null : img)}
            >
              <span>{original === img ? 'Original' : name}</span>
            </button>
          ))}
        </div>
        <div>
          <span className="vt-k">Style comparison　/　Sample</span>
          <h2>
            Same shape.
            <br />
            Different <i>mood.</i>
          </h2>
          <p>
            Amber adds definition at the brow. Muse lets your eyes stand out. See which one feels more like you.
          </p>
          <Link href={trial + '/compare'} className="vt-pill">
            Compare styles <ArrowRight size={18} />
          </Link>
          <small className="vt-sample-tip">Select either photo to see it without glasses.</small>
        </div>
      </section>
      <section className="vt-edit vt-shelf" aria-labelledby="frame-shapes">
        <div>
          <h2 id="frame-shapes">Find your shape</h2>
          <button
            ref={rangeToggle}
            className="vt-browse"
            type="button"
            aria-expanded={browse}
            aria-controls="frame-range"
            onClick={() => setBrowse(!browse)}
          >
            {browse ? 'Show featured' : `All ${frames.length} styles`} <ArrowRight size={18} />
          </button>
        </div>
        <div id="frame-range">
          {browse ? (
            <>
              <div className="vt-range-intro">
                <p>Choose up to four in Frame Compare. Each successful preview uses one credit.</p>
                <Link href={trial + '/compare'}>Compare frames <ArrowRight size={17} /></Link>
              </div>
              <ul className="vt-frames">
                {frames.map(({ name, assetPath }) => (
                  <li key={assetPath}>
                    <Image src={'/' + assetPath} alt="" width={300} height={200} sizes="(max-width: 760px) 44vw, 22vw" />
                    <strong>{name}</strong>
                  </li>
                ))}
              </ul>
              <div className="vt-range-end">
                <Link href={trial + '/compare'} className="vt-pill">
                  Start a comparison <ArrowRight size={17} />
                </Link>
                <button
                  type="button"
                  className="vt-browse"
                  onClick={() => {
                    setBrowse(false)
                    rangeToggle.current?.focus()
                  }}
                >
                  Back to featured
                </button>
              </div>
            </>
          ) : (
            <div className="vt-frames">
              {shapes.map((item) => (
                <button key={item.image} type="button" onClick={() => open(item)} aria-haspopup="dialog">
                  <span className={'vt-product vt-' + item.image + '-frame'} />
                  <strong>{item.title}</strong>
                  <ArrowUpRight size={19} />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
      <dialog ref={dialog} aria-labelledby="vt-inspiration" className="vt-panel">
        <button type="button" className="vt-close" aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <div className="vt-feature">
          <div>
            <span className="vt-k">
              {look ? 'The Frame Edit　/　' + look.style : 'AI Eyewear Stylist　/　Beta'}
            </span>
            <h2 id="vt-inspiration">{look?.title ?? 'A second opinion.'}</h2>
            {!look && (
              <div className="vt-options">
                {advice.map(([name], i) => (
                  <button type="button" key={name} aria-pressed={choice === i} onClick={() => setChoice(i)}>
                    {name}
                  </button>
                ))}
              </div>
            )}
            <p aria-live="polite">{look?.note ?? advice[choice][1]}</p>
            <div className="vt-ctas">
              <Link className="vt-pill" href="/en/style-explorer">
                Explore styles <ArrowRight size={16} />
              </Link>
              <Link className="vt-text" href={trial}>
                Try my frame
              </Link>
            </div>
            <Link href={detector} className="vt-text">
              Free face shape check →
            </Link>
          </div>
          <div className="vt-portrait" style={{ backgroundImage: 'url(/assets/consumer15/' + (look?.image ?? advice[choice][2]) + '.webp)' }}>
            <span>Style inspiration</span>
          </div>
        </div>
      </dialog>
    </div>
  )
}
