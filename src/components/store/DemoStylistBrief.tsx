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

export function DemoStylistBrief({ merchantSessionId, merchantSlug, catalog, onApply, initialFilters, onCancel }: Props) {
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
    <section aria-label="AI Eyewear Stylist" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <h2 className="font-serif text-2xl font-semibold text-slate-950">What’s your look?</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">Pick a direction or skip either question. You can change your mind.</p>
      <form onSubmit={event => { event.preventDefault(); void search(draft) }}>
        <fieldset disabled={busy} className="min-w-0">
          {questions.map(({ key, prompt, choices }) => (
            <fieldset key={key} className="mt-5 min-w-0">
              <legend className="text-sm font-semibold text-slate-900">{prompt}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {choices.map(([value, label]) => {
                  const active = draft[key] === value
                  return (
                    <button type="button" key={value} aria-pressed={active}
                      onClick={() => edit({ ...draft, [key]: active ? undefined : value })}
                      className={'min-h-11 rounded-full border px-3 text-sm font-medium focus-visible:outline-offset-2 sm:px-5 ' +
                        (active ? 'border-teal-900 bg-teal-900 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-teal-700')}>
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
              {expanded && <div className="mb-3 grid min-w-0 gap-3 text-sm font-medium text-slate-700 sm:grid-cols-3">
                {fields.map(key => {
                  const options = Array.from(new Set(catalog.map(f => f[key]?.trim().toLowerCase()).filter((v): v is string => Boolean(v)))).sort()
                  return options.length ? (
                    <label key={key} className="min-w-0 capitalize">{key}
                      <select value={draft[key] ?? ''} onChange={e => edit({ ...draft, [key]: e.target.value || undefined })}
                        className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-2 text-base font-normal capitalize text-slate-900" name={key}>
                        <option value="">Any {key}</option>
                        {options.map(value => <option key={value} value={value}>{value}</option>)}
                      </select>
                    </label>
                  ) : null
                })}
              </div>}
            </div>
          )}
          <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-teal-900" checked={Boolean(draft.preparedOnly)} onChange={event => edit({ ...draft, preparedOnly: event.target.checked })} />
            Only show frames with prepared previews
          </label>
          <p className="text-sm leading-5 text-slate-600">Rowan and Lane have sample try-ons. Uncheck to browse the full collection. Demo frames are not for sale.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" className="min-h-12 w-full rounded-xl bg-teal-900 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 sm:w-auto">
              {busy ? 'Finding frames…' : 'Find frames'}
            </button>
            {onCancel && <button type="button" onClick={onCancel} className="min-h-11 px-3 text-sm font-semibold text-teal-800">Keep my current picks</button>}
          </div>
        </fieldset>
      </form>
      {feedback && <div ref={notice} role="status" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <p>{feedback.text}</p>
        {recovery && <button type="button" onClick={() => void search(recovery.filters)} className="min-h-11 font-semibold underline underline-offset-4">{recovery.label}</button>}
      </div>}
      {frames.length > 0 && <>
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
        {!draft.preparedOnly && <button type="button" className="mt-3 min-h-11 text-left text-sm font-semibold text-teal-800 underline underline-offset-4"
          onClick={() => void search({ occasion: draft.occasion, impression: draft.impression, preparedOnly: true })}>
          Keep my style and show demo try-ons without frame filters
        </button>}
      </>}
    </section>
  )
}
