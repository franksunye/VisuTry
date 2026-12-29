'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { publicMerchantImageUrl, shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'
import type { StylistFilters } from '@/modules/store/contracts/requests'
import type { PublicMerchantCatalogFrame } from '@/modules/store/application/get-public-merchant'

type Frame = PublicMerchantCatalogFrame & { reason: string }
type Props = {
  merchantSessionId: string
  merchantSlug: string
  catalog: PublicMerchantCatalogFrame[]
  onApply: (filters: StylistFilters | null) => void
  initialFilters?: StylistFilters | null
  compactPrepared?: boolean
  onCancel?: () => void
}

const fields = ['shape', 'color', 'material'] as const
const questions = [
  { key: 'occasion', prompt: 'Where will you wear them most?', choices: [
    ['work', 'At work'], ['everyday', 'Every day'], ['social', 'Going out'],
  ] },
  { key: 'impression', prompt: 'How do you want to come across?', choices: [
    ['polished', 'Polished'], ['approachable', 'Approachable'], ['expressive', 'Expressive'],
  ] },
] as const

type Recovery = { label: string; filters: StylistFilters }
type Feedback = { text: string; recovery?: Recovery }

function noMatch(filters: StylistFilters, catalog: PublicMerchantCatalogFrame[]): Feedback {
  const matching = catalog.filter(frame => fields.every(key => !filters[key] || frame[key]?.trim().toLowerCase() === filters[key]))
  if (filters.preparedOnly && matching.length) {
    const names = matching.slice(0, 2).map(frame => frame.name).join(' and ')
    return {
      text: 'No matches with a prepared preview. ' + names + (matching.length === 1 ? ' matches' : ' match') + ' your filters in the full collection.',
      recovery: { label: 'See catalog matches', filters: { ...filters, preparedOnly: false } },
    }
  }
  const { occasion, impression, preparedOnly } = filters
  return {
    text: 'No matches for this combination. Keep your style choices and try a wider range of frames.',
    recovery: { label: 'Clear frame filters', filters: { occasion, impression, preparedOnly } },
  }
}

export function DemoStylistBrief({ merchantSessionId, merchantSlug, catalog, onApply, initialFilters, onCancel, compactPrepared }: Props) {
  const [draft, setDraft] = useState<StylistFilters>(() => ({ preparedOnly: true, ...initialFilters }))
  const [frames, setFrames] = useState<Frame[]>([])
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState(() => fields.some(key => Boolean(initialFilters?.[key])))

  const notice = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (feedback) notice.current?.scrollIntoView?.({ block: 'nearest' })
  }, [feedback])

  function edit(next: StylistFilters) {
    setDraft(next)
    setFrames([])
    setFeedback(null)
    onApply(null)
  }

  async function search(stylist: StylistFilters) {
    if (busy) return
    edit(stylist)
    setBusy(true)
    try {
      const res = await fetch('/api/store/sessions/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug, merchantSessionId, stylist: { ...stylist, previewOnly: true }, locale: 'en',
          deviceType: window.innerWidth <= 768 ? 'mobile' : 'desktop',
          clientActionId: 'brief:' + Date.now() + ':' + Math.random().toString(36).slice(2),
        }),
      })
      const json = await res.json()
      const status = json?.data?.stylistStatus
      if (!res.ok || !json.success || !Array.isArray(json.data?.frames)) throw new Error()
      if (status === 'MATCH' && json.data.frames.length > 0 && json.data.frames.length <= 3) {
        setFrames(json.data.frames)
        onApply(stylist)
      } else if (status === 'NO_MATCH') {
        setFeedback(noMatch(stylist, catalog))
      } else if (status === 'CATALOG_UNAVAILABLE') {
        setFeedback({ text: 'This collection has no eligible frames right now. Please try again later.' })
      } else if (status === 'CLARIFY') {
        setFeedback({ text: 'Check your frame filters and search again.' })
      } else throw new Error()
    } catch {
      setFeedback({ text: 'Could not refresh the shortlist. Please retry.' })
    } finally {
      setBusy(false)
    }
  }

  const recovery = feedback?.recovery
  return (
    <section aria-label="AI Eyewear Stylist" className="min-w-0">
      <div className="grid items-stretch md:grid-cols-[40%_1fr] md:gap-10">
      <div className="relative hidden overflow-hidden rounded-xl bg-[#eae8e1] md:block">
        <Image src="/assets/demo/visutry-demo-shopper-v1.png" alt="Demo portrait" fill unoptimized className="object-cover" />
      </div>
      <form className="min-w-0 py-2" onSubmit={event => { event.preventDefault(); void search(draft) }}>
        <h2 className="font-serif text-[1.9rem] font-normal leading-tight tracking-tight sm:text-[2.5rem]">What feels <em>like you?</em></h2>
        <p className="mt-2 text-sm leading-5 text-[#49675e]">Pick one of each, or leave either open.</p>
        <fieldset disabled={busy} className="min-w-0">
          {questions.map(({ key, prompt, choices }) => (
            <fieldset key={key} className="mt-4 min-w-0">
              <legend className="text-sm font-semibold text-slate-900">{prompt}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {choices.map(([value, label]) => {
                  const active = draft[key] === value
                  return (
                    <button type="button" key={value} aria-pressed={active}
                      onClick={() => edit({ ...draft, [key]: active ? undefined : value })}
                      className={'min-h-11 rounded-full border px-3 text-sm font-medium focus-visible:outline-offset-2 sm:px-4 ' +
                        (active ? 'border-[#153f38] bg-[#153f38] text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-teal-700')}>
                      {label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ))}
          {catalog.length > 0 && (
            <div className="mt-3 border-b border-slate-100">
              <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
                className="min-h-11 text-left text-sm font-semibold text-teal-800">
                {expanded ? '−' : '+'} Frame filters{fields.some(key => draft[key]) ? ' · ' + fields.map(key => draft[key]).filter(Boolean).join(', ') : ''}
              </button>
              {expanded && <div className="mb-3 grid min-w-0 gap-3 text-sm font-medium text-slate-700 sm:grid-cols-2">
                {fields.map(key => {
                  const options = Array.from(new Set(catalog.map(f => f[key]?.trim().toLowerCase()).filter((v): v is string => Boolean(v)))).sort()
                  return options.length ? (
                    <label key={key} className={key === 'material' ? 'min-w-0 capitalize sm:col-span-2' : 'min-w-0 capitalize'}>{key}
                      <span className="relative mt-1 block">
                      <select value={draft[key] ?? ''} onChange={e => edit({ ...draft, [key]: e.target.value || undefined })}
                        className="block h-12 w-full appearance-none rounded-lg border border-[#bfcac4] bg-white pl-3 pr-8 text-base font-normal capitalize leading-6 text-[#162e2b]" name={key}>
                        <option value="">Any {key}</option>
                        {options.map(value => <option key={value} value={value}>{value}</option>)}
                      </select>
                      <span aria-hidden="true" className="pointer-events-none absolute right-4 top-[18px] h-2 w-2 rotate-45 border-b-2 border-r-2 border-[#49675e]" />
                      </span>
                    </label>
                  ) : null
                })}
              </div>}
            </div>
          )}
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-teal-900" checked={Boolean(draft.preparedOnly)} onChange={event => edit({ ...draft, preparedOnly: event.target.checked })} />
            Only show frames with prepared previews
          </label>
          <p className="text-sm leading-5 text-slate-600">Try Lane and Rowan on the demo portrait, or uncheck to explore all ten. Samples are not for sale.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" className="min-h-12 w-full rounded-full bg-[#153f38] px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
              {busy ? 'Finding frames…' : 'Find frames'}
            </button>
            {onCancel && <button type="button" onClick={onCancel} className="min-h-11 px-3 text-sm font-semibold text-teal-800">Keep my current picks</button>}
          </div>
        </fieldset>
      </form></div>
      {feedback && <div ref={notice} role="status" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <p>{feedback.text}</p>
        {recovery && <button type="button" onClick={() => void search(recovery.filters)} className="min-h-11 font-semibold underline underline-offset-4">{recovery.label}</button>}
      </div>}
      {frames.length > 0 && !(compactPrepared && draft.preparedOnly) && <>
        {!draft.preparedOnly && <p className="mt-5 text-sm text-[#49675e]">Catalog matches only. Switching to demo try-ons keeps your style and clears frame filters.</p>}
        <ul aria-label="Stylist shortlist" aria-live="polite" className={'mt-5 grid scroll-mt-4 gap-3 ' + (frames.length === 3 ? 'lg:grid-cols-3' : frames.length === 2 ? 'sm:grid-cols-2' : '')}>
          {frames.map((frame, index) => {
            const src = publicMerchantImageUrl(frame.imageUrl)
            return <li key={frame.id} className={'min-w-0 rounded-2xl border p-4 ' + (index === 0 ? 'border-teal-300 bg-teal-50/50' : 'border-slate-200')}>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800">{index === 0 ? 'First choice' : frames.length === 2 ? 'Alternative' : 'Alternative ' + index}</p>
              {src && <div className="relative my-2 h-28"><Image alt={frame.name} src={src} fill sizes="300px" unoptimized={shouldBypassMerchantImageOptimization(src)} className="object-contain" /></div>}
              <h3 className="mt-2 font-semibold text-slate-950">{frame.name}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-700">{frame.reason}</p>
            </li>
          })}
        </ul>
        {!draft.preparedOnly && <button type="button" className="mt-3 min-h-12 rounded-full bg-[#153f38] px-5 py-3 text-sm font-semibold text-white"
          onClick={() => void search({ occasion: draft.occasion, impression: draft.impression, preparedOnly: true })}>
          Keep my style and try the two demo frames
        </button>}
      </>}
    </section>
  )
}
