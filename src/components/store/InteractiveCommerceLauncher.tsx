'use client'

import { VeyraClose } from './VeyraClose'
import './VeyraFont.module.css'
import { DemoMerchantPreview } from './DemoMerchantPreview'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Loader2, LockKeyhole, X } from 'lucide-react'
import {
  createMerchantContinuation,
  getMerchantContinuationFromUrl,
  MERCHANT_CONTINUATION_PARAM,
} from '@/lib/commerce-handoff/merchant-continuation'
import type { PublicMerchantProfile } from '@/modules/store/application/get-public-merchant'
import type { PublicTryOnUnavailableReason } from '@/modules/store/application/get-public-experience-discovery'

const LazyStoreShopperExperience = dynamic(
  () => import('@/components/store/StoreShopperExperience').then((module) => module.StoreShopperExperience),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-40 items-center justify-center gap-2 rounded-[2rem] border border-slate-200 bg-white p-8 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
        Loading the interactive experience…
      </div>
    ),
  },
)

type InteractiveCommerceLauncherProps = {
  merchantSlug: string
  experienceSlug?: string
  locale: string
  publicPocStorage: boolean
  generativeTryOnAvailable?: boolean
  generativeTryOnUnavailableReason?: PublicTryOnUnavailableReason | null
  initialPublicMerchant?: PublicMerchantProfile | null
  initialKioskMode?: boolean
}

/**
 * Keep the public discovery route server-first. The interactive runtime,
 * upload UI, recommendation flow, and Try-On/Compare client graph only enter
 * the page after an explicit shopper action.
 */
export function InteractiveCommerceLauncher({
  merchantSlug,
  experienceSlug,
  locale,
  publicPocStorage,
  generativeTryOnAvailable = true,
  generativeTryOnUnavailableReason,
  initialPublicMerchant = null,
  initialKioskMode = false,
}: InteractiveCommerceLauncherProps) {
  const [started, setStarted] = useState(initialKioskMode)
  const [kioskMode, setKioskMode] = useState(initialKioskMode)
  const [stylist, setStylist] = useState(false)
  const demoEligible = !initialKioskMode && locale === 'en' && !experienceSlug && merchantSlug === 'visutry-demo-optical'
    && initialPublicMerchant?.isCanonicalVisuTryDemo === true && generativeTryOnAvailable
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!demoEligible || started) return
    function launch(e: MouseEvent) {
      if (e.defaultPrevented || e.button || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return
      const link = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[data-demo-stylist]')
      if (!link) return
      e.preventDefault()
      opener.current = link
      setStylist(true)
      setStarted(true)
    }
    document.addEventListener('click', launch)
    return () => document.removeEventListener('click', launch)
  }, [demoEligible, started])
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const tryOnUnavailableCopy = generativeTryOnUnavailableReason === 'COMMERCIAL_INACTIVE'
    ? 'Virtual Try-On is unavailable because this plan period has ended.'
    : generativeTryOnUnavailableReason === 'USAGE_EXHAUSTED'
      ? 'Virtual Try-On is paused because included usage has been reached.'
      : generativeTryOnUnavailableReason === 'TEMPORARILY_UNAVAILABLE'
        ? 'Virtual Try-On is temporarily unavailable. Please try again later.'
        : 'Virtual Try-On is available on Launch and above.'

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (!params.has(MERCHANT_CONTINUATION_PARAM)) {
      if (demoEligible && params.get('stylist') === '1') {
        setStylist(true)
        setStarted(true)
      }
      return
    }

    const expected = createMerchantContinuation({
      locale,
      merchantSlug,
      experienceType: experienceSlug ? 'CAMPAIGN' : 'STORE',
      experienceSlug,
    })
    const current = getMerchantContinuationFromUrl(`${window.location.pathname}${window.location.search}`)
    if (expected && current?.canonicalReturnPath === expected.canonicalReturnPath) setStarted(true)
  }, [experienceSlug, locale, merchantSlug, demoEligible])

  useEffect(() => {
    if (!started) return

    const previousOverflow = document.body.style.overflow
    if (!kioskMode) document.body.style.overflow = 'hidden'
    if (!kioskMode) {
      if (!opener.current && document.activeElement instanceof HTMLElement) opener.current = document.activeElement
      closeButtonRef.current?.focus({ preventScroll: true })
    }

    return () => {
      document.body.style.overflow = previousOverflow
      opener.current?.focus({ preventScroll: true })
      opener.current = null
    }
  }, [kioskMode, started])

  function closeWorkspace() {
    if (stylist) {
      const url = new URL(window.location.href)
      if (url.searchParams.get('stylist') === '1') {
        url.searchParams.delete('stylist')
        window.history.replaceState(window.history.state, '', url)
      }
    }
    setStarted(false)
  }

  if (started) {
    if (kioskMode) {
      return (
        <main className="min-h-[100svh] bg-[#f7f8fb] px-2 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] sm:px-4">
          <LazyStoreShopperExperience
            merchantSlug={merchantSlug}
            experienceSlug={experienceSlug}
            locale={locale}
            publicPocStorage={publicPocStorage}
            initialPublicMerchant={initialPublicMerchant}
            kioskMode
          />
        </main>
      )
    }
    return (
      <div className={`fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] ${stylist ? 'grid place-items-center' : 'p-3 sm:p-6'}`}>
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby={stylist ? undefined : 'interactive-shopping-dialog-title'}
          aria-label={stylist ? 'AI Eyewear Stylist' : undefined}
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeWorkspace()
            if (stylist && event.key === 'Tab') {
              const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
                'a[href],button:enabled,input:enabled,textarea:enabled,select:enabled,[tabindex="0"]',
              )).filter(el => el.getClientRects().length > 0)
              const first = items[0]
              const last = items[items.length - 1]
              if (first && last && document.activeElement === (event.shiftKey ? first : last)) {
                event.preventDefault()
                ;(event.shiftKey ? last : first).focus()
              }
            }
          }}
          className={`mx-auto flex w-full flex-col overflow-hidden shadow-2xl ${stylist
            ? 'bg-white h-[100dvh]'
            : 'bg-[#f7f8fb] h-[calc(100vh-1.5rem)] max-h-[60rem] max-w-7xl rounded-[2rem] sm:h-[calc(100vh-3rem)]'}`}
        >
          {!stylist && <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-5 py-4 sm:px-7">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">VisuTry</p>
              <h2 id="interactive-shopping-dialog-title" className="mt-1 text-sm font-semibold text-slate-950 sm:text-base">
                Try-on workspace
              </h2>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setStarted(false)}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              aria-label="Close try-on workspace"
            >
              <span className="hidden sm:inline">Close</span>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>}
          <div data-store-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <VeyraClose.Provider value={stylist && demoEligible ? closeWorkspace : null}>
            <section aria-label="Interactive shopping experience" className={stylist ? 'text-[#162e2b]' : 'border-slate-200/80 bg-[#f7f8fb] px-4 py-8 sm:px-6 lg:px-8'}>
              <LazyStoreShopperExperience
                merchantSlug={merchantSlug}
                experienceSlug={experienceSlug}
                locale={locale}
                publicPocStorage={publicPocStorage}
                initialPublicMerchant={initialPublicMerchant}
                kioskMode={false}
                stylist={stylist && demoEligible}
              />
            </section>
            </VeyraClose.Provider>
          </div>
        </section>
      </div>
    )
  }

  return (
    <section
      aria-labelledby="interactive-shopping"
      data-presentation-cta="shopping-interest"
      className="border-t border-slate-200/80 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto flex max-w-4xl flex-wrap flex-col items-start justify-between gap-6 rounded-[2rem] border border-slate-200 bg-[#f8fafc] p-6 sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 id="interactive-shopping" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
            {demoEligible ? 'Explore two looks with the demo stylist' : 'Try these frames on your photo'}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            {demoEligible ? 'See sample frames on a prepared portrait. No photo needed.' : 'Get a private shortlist and virtual try-on when you are ready.'}
          </p>
        </div>
        {demoEligible && (
          <button type="button" onClick={() => { setStylist(true); setStarted(true) }}
            className="shrink-0 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800">
            AI Eyewear Stylist
          </button>
        )}
        <button
          type="button"
          data-store-tryon=""
          onClick={generativeTryOnAvailable ? () => { setStylist(false); setStarted(true) } : undefined}
          disabled={!generativeTryOnAvailable}
          aria-disabled={!generativeTryOnAvailable}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600 disabled:hover:bg-slate-200"
        >
          {generativeTryOnAvailable ? 'Try on your photo' : tryOnUnavailableCopy}
          {generativeTryOnAvailable ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : <LockKeyhole className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {demoEligible && <DemoMerchantPreview />}
    </section>
  )
}

