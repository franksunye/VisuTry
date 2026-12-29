'use client'

import { usePathname } from 'next/navigation'
import { ChevronDown, Glasses, Menu, Shirt, Footprints, Watch, ChevronRight, X } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import Link from '@/components/layout/PublicLink'
import './consumer15.css'

export function isConsumerPage(path: string | null) {
  return /^\/en(?:\/(?:face-shape-detector|face-analysis|auth\/signin|try-on(?:\/[^/]+(?:\/compare)?)?|style-explorer|dashboard(?:\/history)?|pricing|payments|share\/[^/]+|success|cancel))?\/?$/.test(
    path ?? '',
  )
}

export function ConsumerShell({ children }: { children: ReactNode }) {
  const path = usePathname()
  return (
    <div
      className={
        'min-h-screen flex flex-col ' +
        (isConsumerPage(path) ? 'consumer15' : 'bg-gradient-to-br from-blue-50 to-indigo-100')
      }
    >
      {children}
    </div>
  )
}

const tools = [
  ['Face shape', '/en/face-shape-detector'],
  ['Analysis', '/en/face-analysis'],
  ['Virtual try-on', '/en/try-on/glasses'],
  ['Compare', '/en/try-on/glasses/compare'],
  ['Pricing', '/en/pricing'],
]
const extras = [
  { icon: Shirt, name: 'Outfits', url: 'outfit', hint: 'Use a standing, full-length photo.' },
  { icon: Footprints, name: 'Shoes', url: 'shoes', hint: 'Keep both feet in view.' },
  { icon: Watch, name: 'Accessories', url: 'accessories', hint: 'Show where the item will sit.' },
]

export function ConsumerNav({ account }: { account: ReactNode }) {
  const path = usePathname()
  const more = useRef<HTMLDialogElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const links = tools.map(([label, href]) => (
    <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} onClick={() => setOpen(false)}>
      {label}
    </Link>
  ))
  const expand = (
    <button
      type="button"
      onClick={() => {
        setOpen(false)
        more.current?.showModal()
      }}
    >
      More try-ons <ChevronDown size={14} />
    </button>
  )
  return (
    <header
      className="vt-mast"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <Link href="/en" aria-label="VisuTry Home" className="vt-brand" onClick={() => setOpen(false)}>
        <Glasses />
        VisuTry
      </Link>
      <nav aria-label="Main navigation">
        {links}
        {expand}
      </nav>
      <div className="vt-user">
        {account}
        <button
          type="button"
          ref={toggle}
          className="vt-toggle"
          aria-label="Toggle menu"
          aria-expanded={open}
          aria-controls="vt-links"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav id="vt-links" aria-label="Mobile navigation">
          {links}
          <Link href="/en/style-explorer" onClick={() => setOpen(false)}>
            Style Explorer
          </Link>
          {expand}
        </nav>
      )}
      <dialog ref={more} className="vt-panel" aria-labelledby="vt-beyond">
        <button type="button" className="vt-close" aria-label="Close" onClick={() => more.current?.close()}>
          <X />
        </button>
        <div className="vt-feature">
          <div>
            <span className="vt-k">More try-ons</span>
            <h2 id="vt-beyond">Beyond eyewear.</h2>
            {extras.map(({ icon: Icon, name, url, hint }) => (
              <Link
                key={name}
                className="vt-extra"
                href={'/en/try-on/' + url}
                onClick={() => more.current?.close()}
              >
                <Icon />
                <span>
                  {name}
                  <small>{hint}</small>
                </span>
                <ChevronRight />
              </Link>
            ))}
            <Link href="/en/style-explorer" className="vt-text" onClick={() => more.current?.close()}>
              Explore eyewear styles →
            </Link>
          </div>
          <div className="vt-portrait" style={{ backgroundImage: 'url(/assets/consumer15/pink.webp)' }} />
        </div>
      </dialog>
    </header>
  )
}
