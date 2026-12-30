'use client'

import { useTranslations } from 'next-intl'
import { hasConsumerNavigation, navigationCopy } from './navigation'
import { usePathname } from 'next/navigation'
import { ChevronDown, Glasses, Menu, Shirt, Footprints, Watch, ChevronRight, X } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import Link from '@/components/layout/PublicLink'
import { useSampleReady } from './useSampleReady'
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
        (hasConsumerNavigation(path) ? 'consumer15' : 'bg-gradient-to-br from-blue-50 to-indigo-100')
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
  const locale = path?.split('/')[1] || 'en'
  const local = locale !== 'en'
  const t = useTranslations('nav')
  const labels = navigationCopy(locale)
  const ready = useSampleReady()
  const explorer = local ? t('explorerShort') : 'Style Explorer'
  const localizedTools = local
    ? [
        [t('detectorShort'), '/' + locale + '/face-shape-detector'],
        [t('advisorShort'), '/' + locale + '/face-analysis'],
        [t('tryOnShort'), '/' + locale + '/try-on/glasses'],
        [t('compareShort'), '/' + locale + '/try-on/glasses/compare'],
        [t('pricing'), '/' + locale + '/pricing'],
      ]
    : tools
  const more = useRef<HTMLDialogElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const links = localizedTools.map(([label, href]) => (
    <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} onClick={() => setOpen(false)}>
      {label}
    </Link>
  ))
  const expand = (
    <button
      type="button"
      disabled={!ready}
      onClick={() => {
        setOpen(false)
        more.current?.showModal()
      }}
    >
      {labels.more} <ChevronDown size={14} />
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
      <Link
        href={`/${locale}`}
        aria-label={local ? 'VisuTry' : 'VisuTry Home'}
        className="vt-brand"
        onClick={() => setOpen(false)}
      >
        <Glasses />
        VisuTry
      </Link>
      <nav aria-label={local ? 'VisuTry' : 'Main navigation'}>
        {links}
        {expand}
      </nav>
      <div className="vt-user">
        {account}
        <button
          type="button"
          disabled={!ready}
          ref={toggle}
          className="vt-toggle"
          aria-label={local ? t('toggleMenu') : 'Toggle menu'}
          aria-expanded={open}
          aria-controls="vt-links"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav id="vt-links" aria-label={local ? 'VisuTry' : 'Mobile navigation'}>
          {links}
          <Link href={`/${locale}/style-explorer`} onClick={() => setOpen(false)}>
            {explorer}
          </Link>
          {expand}
        </nav>
      )}
      <dialog ref={more} className="vt-panel" aria-labelledby="vt-beyond">
        <button type="button" className="vt-close" aria-label={labels.close} onClick={() => more.current?.close()}>
          <X />
        </button>
        <div className="vt-feature">
          <div>
            <span className="vt-k">{labels.more}</span>
            <h2 id="vt-beyond">{labels.heading}</h2>
            {extras.map(({ icon: Icon, name, url, hint }) => (
              <Link
                key={name}
                className="vt-extra"
                href={'/' + locale + '/try-on/' + url}
                onClick={() => more.current?.close()}
              >
                <Icon />
                <span>
                  {local ? labels[url as 'outfit' | 'shoes' | 'accessories'] : name}
                  {!local && <small>{hint}</small>}
                </span>
                <ChevronRight />
              </Link>
            ))}
            <Link href={`/${locale}/style-explorer`} className="vt-text" onClick={() => more.current?.close()}>
              {local ? explorer : 'Explore eyewear styles →'}
            </Link>
          </div>
          <div className="vt-portrait" style={{ backgroundImage: 'url(/assets/consumer15/pink.webp)' }} />
        </div>
      </dialog>
    </header>
  )
}
