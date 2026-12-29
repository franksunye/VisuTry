'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import type { PublicMerchantCatalogFrame, PublicMerchantProfile } from '@/modules/store/application/get-public-merchant'
import type { StylistFilters } from '@/modules/store/contracts/requests'
import { publicMerchantImageUrl, shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'
import { DemoStylistBrief } from './DemoStylistBrief'
import { StoreTryOnComparePanel } from './StoreTryOnComparePanel'

type Props = {
  merchant: PublicMerchantProfile
  sessionId?: string
  starting: boolean
  onStart: () => void
  error: string | null
  catalog: PublicMerchantCatalogFrame[]
  catalogBusy: boolean
  catalogError: string | null
  onRetryCatalog: () => void
  filters: StylistFilters | null
  activeFilters: StylistFilters | null
  onApply: (filters: StylistFilters | null) => void
  editing: boolean
  onEdit: (editing: boolean) => void
  preparing: boolean
  onPrepare: () => void
  profileShape: string | null
  recommendations: Array<PublicMerchantCatalogFrame & { reason: string }>
  selectedIds: string[]
  onToggle: (id: string) => void
  limit: number
  saving: boolean
  saved: boolean
  onSave: () => void
  decisionResultToken: string | null
  decisionResultHref: string | null
  onError: (message: string) => void
}

const primary = 'inline-flex min-h-12 items-center justify-center rounded-xl bg-teal-900 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50'
const secondary = 'min-h-11 text-sm font-semibold text-teal-900 underline underline-offset-4'
const portrait = '/assets/demo/visutry-demo-shopper-v1.png'

export function DemoStylistJourney({
  merchant, sessionId, starting, onStart, error, catalog, catalogBusy, catalogError, onRetryCatalog,
  filters, activeFilters, onApply, editing, onEdit, preparing, onPrepare, profileShape, recommendations,
  selectedIds, onToggle, limit, saving, saved, onSave, decisionResultToken, decisionResultHref, onError,
}: Props) {
  const top = useRef<HTMLDivElement>(null)
  const brief = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [compared, setCompared] = useState(false)
  const choosing = editing || !recommendations.length
  const warning = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (error) warning.current?.scrollIntoView?.({ block: 'nearest' })
  }, [error, preparing])
  const selected = recommendations.filter(f => selectedIds.includes(f.id))
  const labels = ['Style', 'Shortlist', 'Try-on', 'Compare']
  const current = choosing ? 0 : !saved ? 1 : compared && selected.length > 1 ? 3 : 2
  useEffect(() => {
    if (sessionId) top.current?.scrollIntoView({ block: 'start' })
  }, [sessionId, current, preparing])
  useEffect(() => {
    if (filters && choosing && !preparing) {
      brief.current?.querySelector('ul[aria-label="Stylist shortlist"]')?.scrollIntoView({ block: 'start' })
    }
  }, [filters, choosing, preparing])

  if (!sessionId) return (
    <section className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white md:grid-cols-2">
      <div className="relative h-36 bg-stone-100 sm:h-44 md:h-auto">
        <Image src={portrait} alt="The demonstration portrait" fill unoptimized className="object-cover object-[center_40%]" />
      </div>
      <div className="self-center space-y-3 p-4 sm:space-y-4 text-sm leading-6 text-slate-700 sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-widest text-teal-800">Guided demo</p>
        <h1 className="font-serif text-3xl font-semibold leading-tight text-slate-950">Find your signature look</h1>
        <p>Tell us where you’ll wear your frames and how you want to look. We’ll explain which pair to try first.</p>
        <p>Explore ten sample frames. Two have prepared try-ons. None are for sale.</p>
        <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5">No personal photo needed. Your private session uses a temporary demo portrait, deleted under our retention policy. Fit is not guaranteed.</p>
        <button className={primary} type="button" onClick={onStart} disabled={starting}>{starting ? 'Starting…' : 'I understand — continue'}</button>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </div>
    </section>
  )

  return (
    <div ref={top} className="mx-auto max-w-4xl space-y-5 pb-5 text-slate-950">
      <ol aria-label="Stylist progress" className="grid grid-cols-4 gap-1.5 pt-2 sm:gap-3">
        {labels.map((label, index) => (
          <li key={label} aria-current={current === index ? 'step' : undefined}
            className={`whitespace-nowrap border-t-4 pt-2 text-center text-xs font-semibold sm:text-sm ${index <= current ? 'border-teal-800 text-teal-900' : 'border-slate-200 text-slate-500'}`}>
            <span className="hidden sm:inline">{index + 1}. </span>{label}
          </li>
        ))}
      </ol>
      {preparing && <div className="grid min-h-52 place-content-center gap-3 text-center" role="status">
        <Loader2 aria-hidden="true" className="mx-auto h-7 w-7 animate-spin text-teal-800" />
        <p className="font-semibold">Refining your shortlist with the demo portrait…</p>
      </div>}
      {choosing && <div ref={brief} hidden={preparing} className="space-y-4">
        {editing && <button className={secondary} type="button" onClick={() => onEdit(false)}>Cancel and return to your picks</button>}
        {catalogBusy ? <p role="status">Loading the collection…</p> : catalogError ? (
          <button className={secondary} type="button" onClick={onRetryCatalog}>Retry loading the collection</button>
        ) : (
          <DemoStylistBrief merchantSessionId={sessionId} merchantSlug={merchant.slug} catalog={catalog}
            onApply={onApply} initialFilters={activeFilters} />
        )}
        {filters?.preparedOnly && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-teal-50 p-4">
            <p className="max-w-md text-sm leading-6 text-teal-950">{editing
              ? 'Replacing this shortlist clears your previous selections, previews and private link. Cancel to keep them.'
              : 'See how these frames suit our sample portrait. No upload needed.'}</p>
            <button type="button" className={primary} disabled={preparing} onClick={onPrepare}>
              {editing ? 'Replace my shortlist' : 'Use demo portrait'}
            </button>
          </div>
        )}
      </div>}

      {/* While editing, keep the previous result and its prepared tiles intact. */}
      {!!recommendations.length && <div hidden={choosing || preparing} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="font-serif text-2xl font-semibold sm:text-3xl">
            {saved ? compared && selected.length > 1 ? 'Which look works best?' : selected.length === 1 ? 'Your prepared look' : 'Your prepared looks' : 'Your picks, in order'}
          </h2>
          <button className={secondary} type="button" disabled={busy || saving} onClick={() => onEdit(true)}>Edit preferences</button>
        </div>
        {!saved ? <>
          <div className="flex items-center gap-4 text-sm leading-6 text-slate-700">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full">
              <Image src={portrait} alt="Sample portrait" fill unoptimized className="object-cover" />
            </div>
            <p>{profileShape && profileShape !== 'unknown' ? `Demo portrait · ${profileShape} face shape. ` : 'Using your style preferences only. '}
              Select {limit > 1 && recommendations.length > 1 ? 'one or two frames' : 'a frame'} to see the prepared {recommendations.length > 1 ? 'looks' : 'look'}.</p>
          </div>
          <div className={`grid gap-3 ${recommendations.length > 1 ? 'sm:grid-cols-2' : 'max-w-lg'}`}>
            {recommendations.map((frame,index) => {
              const checked = selectedIds.includes(frame.id)
              const src = publicMerchantImageUrl(frame.imageUrl)
              return <button key={frame.id} type="button" aria-label={`${checked ? 'Remove' : 'Select'} ${frame.name}`}
                aria-pressed={checked} disabled={saving || (!checked && selectedIds.length >= limit)}
                className={`flex flex-col rounded-2xl border bg-white p-4 text-left disabled:opacity-70 ${checked ? 'border-teal-800 ring-1 ring-teal-800' : 'border-slate-200 hover:border-teal-600'}`}
                onClick={() => onToggle(frame.id)}>
                <span className="flex w-full items-center justify-between text-xs font-semibold text-teal-900">
                  {index === 0 ? 'First choice' : 'Alternative'}
                  {checked ? <CheckCircle2 className="h-5 w-5" /> : <span className="h-5 w-5 rounded-full border border-slate-400" />}
                </span>
                {src && <span className="relative my-2 h-20 w-full sm:h-32"><Image src={src} alt="" fill sizes="360px" unoptimized={shouldBypassMerchantImageOptimization(src)} className="object-contain" /></span>}
                <span className="mt-2 font-semibold">{frame.name}</span>
                <span className="mt-1 text-sm leading-6 text-slate-700">{frame.reason}</span>
              </button>
            })}
          </div>
          {merchant.experiencePolicy.tryOnEnabled && decisionResultToken && limit > 0
            ? <button className={`${primary} w-full sm:w-auto`} type="button" data-testid="store-tryon-start" disabled={!selected.length || saving} onClick={onSave}>
                {saving ? 'Saving your picks…' : selected.length ? `Try on ${selected.length} frame${selected.length > 1 ? 's' : ''}` : 'Select a frame to continue'}
              </button>
            : <p role="status">Previews are unavailable. You can still review your picks or edit your preferences.</p>}
        </> : (
          <StoreTryOnComparePanel key={decisionResultToken} merchantSlug={merchant.slug} experienceType="STORE" locale="en"
            merchantSessionId={sessionId} decisionResultToken={decisionResultToken} selectedFrames={selected}
            accent="#134e4a" onError={onError} experiencePolicy={merchant.experiencePolicy}
            decisionResultHref={decisionResultHref} onCompareStarted={setCompared} onStylistBusy={setBusy}
            stylist stylistIntent={activeFilters ?? undefined} />
        )}
      </div>}
      {error && <p ref={warning} role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  )
}
