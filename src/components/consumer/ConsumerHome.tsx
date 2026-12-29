'use client'

import { useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Glasses, Plus, ScanFace, ShieldCheck, Sparkles, X } from 'lucide-react'
import Link from '@/components/layout/PublicLink'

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
const background = (name: string) => ({ backgroundImage: 'url(/assets/consumer15/' + name + '.webp)' })
const trial = '/en/try-on/glasses'
const detector = '/en/face-shape-detector'

export function ConsumerHome({ stylist }: { stylist: boolean }) {
  const [sample, setSample] = useState(0)
  const [story, setStory] = useState<number | null>(null)
  const [choice, setChoice] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const look = story === null ? null : looks[story]
  function open(index: number | null) {
    setStory(index)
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
        <div className="vt-model" style={background(looks[sample].image)}>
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
      <section className="vt-edit">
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
            return (
              <button type="button" key={item.image} onClick={() => open(index)}>
                <span style={background(item.image)}>0{number + 1}</span>
                <ArrowUpRight />
                <strong>{item.title}</strong>
                <small>{item.style}</small>
              </button>
            )
          })}
        </div>
      </section>
      <section className="vt-duet">
        <div>
          {[
            ['amber', 'Amber'],
            ['wire', 'Muse'],
          ].map(([img, name]) => (
            <figure key={img} style={background(img)}>
              <figcaption>{name}</figcaption>
            </figure>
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
          <div className="vt-portrait" style={background(look?.image ?? advice[choice][2])}>
            <span>Style inspiration</span>
          </div>
        </div>
      </dialog>
    </div>
  )
}
