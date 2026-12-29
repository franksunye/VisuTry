'use client'

import Image from 'next/image'
import { VeyraClose } from './VeyraClose'
import { VeyraJourney } from './VeyraJourney'
import { useContext, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import type { PublicMerchantCatalogFrame, PublicMerchantProfile } from '@/modules/store/application/get-public-merchant'
import type { StylistFilters } from '@/modules/store/contracts/requests'
import { publicMerchantImageUrl, shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'
import { DemoStylistBrief } from './DemoStylistBrief'
import { StoreTryOnComparePanel } from './StoreTryOnComparePanel'

export type DemoJourneyProps = {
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

const primary = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#153f38] px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50'
const secondary = 'min-h-11 text-sm font-semibold text-teal-900 underline underline-offset-4'
const portrait = '/assets/demo/visutry-demo-shopper-v1.png'

export function DemoStylistJourney(props: DemoJourneyProps) {
  const close = useContext(VeyraClose)
  const [advanced, setAdvanced] = useState(false)
  if (!close) return <ClassicJourney {...props} />
  if (advanced) return <>
    <div className="flex justify-between px-6 py-3">
      <button type="button" onClick={() => setAdvanced(false)}>Back to stylist</button>
      <button type="button" onClick={close}>Close</button>
    </div>
    <ClassicJourney {...props} />
  </>
  return <VeyraJourney {...props} close={close} advanced={() => setAdvanced(true)} />
}

function ClassicJourney({
  merchant, sessionId, starting, onStart, error, catalog, catalogBusy, catalogError, onRetryCatalog,
  filters, activeFilters, onApply, editing, onEdit, preparing, onPrepare, profileShape, recommendations,
  selectedIds, onToggle, limit, saving, saved, onSave, decisionResultToken, decisionResultHref, onError,
}: DemoJourneyProps) {
  const top = useRef<HTMLDivElement>(null)
  const brief = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const prepared = useRef<StylistFilters | null>(null)
  const choosing = editing || !recommendations.length
  const warning = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (error) warning.current?.scrollIntoView?.({ block: 'nearest' })
  }, [error, preparing])
  const selected = recommendations.filter(f => selectedIds.includes(f.id))
  const labels = ['Style', 'Frames', 'Try-on']
  const current = choosing ? 0 : !saved ? 1 : 2
  useEffect(() => {
    if (sessionId) top.current?.scrollIntoView?.({ block: 'start' })
  }, [sessionId, current, preparing])
  useEffect(() => {
    if (!filters) {
      prepared.current = null
      return
    }
    if (!choosing || preparing) return
    if (filters.preparedOnly && !editing) {
      // A successful preview authorizes one preparation per explicit search.
      // Keep the last good private result until replacement is confirmed.
      if (prepared.current !== filters) {
        prepared.current = filters
        onPrepare()
      }
    } else {
      brief.current?.querySelector('[data-shortlist-action],ul[aria-label="Stylist shortlist"]')?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [filters, editing, choosing, preparing, onPrepare])

  if (!sessionId) return (
    <section className="grid md:min-h-[min(calc(100dvh-7rem),40rem)] md:grid-cols-[46%_1fr]">
      <div className="relative h-[clamp(12rem,32svh,21rem)] bg-stone-100 md:h-auto md:min-h-[28rem]">
        <Image src={portrait} alt="The demonstration portrait" fill unoptimized className="object-cover object-[center_40%]" />
        <div className="absolute inset-x-[8%] bottom-6 hidden justify-evenly rounded-xl bg-[#faf9f6]/95 p-3 md:flex">
          {['round','rectangle'].map(shape => <div key={shape} className="relative h-20 w-[44%]">
            <Image src={`/assets/glasses-presets/${shape}-classic.jpg`} alt="" fill sizes="170px" className="object-contain mix-blend-multiply" />
          </div>)}
        </div>
      </div>
      <div className="self-center px-6 py-7 sm:p-10 lg:px-14">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#49675e]">Guided demo</p>
        <h1 className="mt-4 font-serif text-[2.35rem] font-normal leading-[1.04] tracking-tight sm:text-5xl">Find your <em>signature look</em></h1>
        <p className="mt-5 leading-6">Tell us where you’ll wear your frames and how you’d like to look. We’ll help you choose between two styles.</p>
        <p className="mt-5 border-t border-[#162e2b]/15 pt-4 text-sm leading-5 text-[#465e58]">Ten sample frames, two prepared try-ons. None are for sale. No personal photo needed.</p>
        <p className="mt-2 text-xs leading-5 text-[#465e58]">Your private session uses a temporary demo portrait, deleted under our retention policy. Fit is not guaranteed.</p>
        <button className={`${primary} mt-6 w-full`} type="button" onClick={onStart} disabled={starting}>{starting ? 'Starting…' : 'I understand — continue'}</button>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      </div>
    </section>
  )

  return (
    <div ref={top} className="mx-auto max-w-[60rem] space-y-4 px-4 pb-5 pt-4 sm:px-8">
      <ol aria-label="Stylist progress" className="grid grid-cols-3 gap-2">
        {labels.map((label, index) => (
          <li key={label} aria-current={current === index ? 'step' : undefined}
            className={`whitespace-nowrap border-t-2 pt-2 text-center text-xs font-semibold sm:text-sm ${index <= current ? 'border-teal-800 text-teal-900' : 'border-slate-200 text-slate-500'}`}>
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
            onApply={onApply} compactPrepared initialFilters={activeFilters} />
        )}
        {filters?.preparedOnly && (editing || error) && (
          <div data-shortlist-action className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#e8efea] p-4">
            <p className="max-w-md text-sm leading-6 text-teal-950">{editing
              ? 'Replacing this shortlist clears your previous selections, previews and private link. Cancel to keep them.'
              : 'Your preferences are saved for this session.'}</p>
            <button type="button" className={primary} disabled={preparing} onClick={onPrepare}>
              {editing ? 'Replace my shortlist' : 'Retry demo portrait'}
            </button>
          </div>
        )}
      </div>}

      {/* While editing, keep the previous result and its prepared tiles intact. */}
      {!!recommendations.length && <div hidden={choosing || preparing} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="font-serif text-3xl font-normal tracking-tight sm:text-4xl">
            {saved ? selected.length > 1 ? 'Which look works best?' : 'Your look' : 'Your shortlist'}
          </h2>
          <button className={secondary} type="button" disabled={busy || saving} onClick={() => onEdit(true)}>Edit preferences</button>
        </div>
        {!saved ? <>
          <div className="flex items-center gap-4 text-sm leading-6 text-slate-700">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full">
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
                className={`flex flex-col rounded-xl border bg-white p-3 sm:p-5 text-left disabled:opacity-70 ${checked ? 'border-teal-800 ring-1 ring-teal-800' : 'border-slate-200 hover:border-teal-600'}`}
                onClick={() => onToggle(frame.id)}>
                <span className="flex w-full items-center justify-between text-xs font-semibold text-teal-900">
                  {index === 0 ? 'First choice' : 'Alternative'}
                  {checked ? <CheckCircle2 className="h-5 w-5" /> : <span className="h-5 w-5 rounded-full border border-slate-400" />}
                </span>
                {src && <span className="relative my-1 h-20 w-full sm:h-28"><Image src={src} alt="" fill sizes="360px" unoptimized={shouldBypassMerchantImageOptimization(src)} className="object-contain" /></span>}
                <span className="mt-1 font-serif text-2xl">{frame.name}</span>
                <span className="mt-1 text-sm leading-5 text-slate-700">{frame.reason}</span>
              </button>
            })}
          </div>
          {merchant.experiencePolicy.tryOnEnabled && decisionResultToken && limit > 0
            ? <button className={`${primary} w-full`} type="button" data-testid="store-tryon-start" disabled={!selected.length || saving} onClick={onSave}>
                {saving ? 'Saving your picks…' : selected.length ? `Try on ${selected.length} frame${selected.length > 1 ? 's' : ''}` : 'Select a frame to continue'}
              </button>
            : <p role="status">Previews are unavailable. You can still review your picks or edit your preferences.</p>}
        </> : (
          <StoreTryOnComparePanel key={decisionResultToken} merchantSlug={merchant.slug} experienceType="STORE" locale="en"
            merchantSessionId={sessionId} decisionResultToken={decisionResultToken} selectedFrames={selected}
            accent="#134e4a" onError={onError} experiencePolicy={merchant.experiencePolicy}
            decisionResultHref={decisionResultHref} onStylistBusy={setBusy}
            stylist stylistVisible={!choosing && !preparing} stylistIntent={activeFilters ?? undefined} />
        )}
      </div>}
      {error && <p ref={warning} role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  )
}
