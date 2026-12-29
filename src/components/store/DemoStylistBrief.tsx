'use client'

import Image from 'next/image'
import { useState } from 'react'
import { publicMerchantImageUrl, shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'
import type { StylistFilters } from '@/modules/store/contracts/requests'
import type { PublicMerchantCatalogFrame } from '@/modules/store/application/get-public-merchant'

type Frame = PublicMerchantCatalogFrame & { reason: string }
type Props = {
  merchantSessionId: string
  merchantSlug: string
  catalog: PublicMerchantCatalogFrame[]
  onApply: (filters: StylistFilters | null) => void
}

const fields = ['shape', 'color', 'material'] as const
const statuses = {
  NO_MATCH: 'No matches. Change a requirement or search the full collection.',
  CATALOG_UNAVAILABLE: 'The collection has no eligible frames right now.',
  CLARIFY: 'Review your choices and search again.',
}

export function DemoStylistBrief({ merchantSessionId, merchantSlug, catalog, onApply }: Props) {
  const [frames, setFrames] = useState<Frame[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [preparedOnly, setPreparedOnly] = useState(true)

  function clear() {
    setFrames([])
    setMessage('')
    onApply(null)
  }

  async function search(data: FormData) {
    if (busy) return
    const stylist: StylistFilters = { preparedOnly }
    for (const key of fields) {
      const value = data.get(key)
      if (typeof value === 'string' && value) stylist[key] = value
    }
    onApply(null)
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/store/sessions/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantSlug, merchantSessionId, stylist, locale: 'en',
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
      } else if (status === 'NO_MATCH' || status === 'CATALOG_UNAVAILABLE' || status === 'CLARIFY') {
        clear()
        setMessage(statuses[status as keyof typeof statuses])
      } else throw new Error()
    } catch {
      clear()
      setMessage('Could not refresh the shortlist. Please retry.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="AI Eyewear Stylist" className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm sm:p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Demo Optical · AI Eyewear Stylist</p>
      <h2 className="mt-2 font-serif text-2xl font-semibold text-slate-950">Find your shortlist</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">Explore up to three frames without a photo. This sample collection is not for sale. Rowan and Lane use prepared demo images, not live renders of your face.</p>
      <form onSubmit={(event) => { event.preventDefault(); void search(new FormData(event.currentTarget)) }} onChange={clear}>
        <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-3 text-sm font-medium text-slate-700 sm:grid-cols-3">
          {fields.map((key) => {
            const options = Array.from(new Set(catalog.map((f) => f[key]?.trim().toLowerCase()).filter((v): v is string => Boolean(v)))).sort()
            return options.length ? (
              <label key={key} className="capitalize">{key}
                <select className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal capitalize text-slate-900" name={key}>
                  <option value="">Any {key}</option>
                  {options.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            ) : null
          })}
          <label className="flex items-center gap-2 sm:col-span-3">
            <input type="checkbox" checked={preparedOnly} onChange={(event) => setPreparedOnly(event.target.checked)} />
            Only show frames with prepared previews
          </label>
        </fieldset>
        <button type="submit" disabled={busy} className="mt-4 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Finding frames…' : 'Find frames'}</button>
      </form>
      {message && <p role="status" className="mt-3 text-sm font-medium text-amber-800">{message}</p>}
      {frames.length > 0 && <>
        <ul aria-label="Stylist shortlist" className="mt-5 grid gap-3 sm:grid-cols-3">
          {frames.map((f) => {
            const src = publicMerchantImageUrl(f.imageUrl)
            return <li key={f.id} className="rounded-2xl border border-slate-200 p-3">
              {src && <div className="relative aspect-[2/1]"><Image alt={f.name} src={src} fill sizes="260px" unoptimized={shouldBypassMerchantImageOptimization(src)} className="object-contain" /></div>}
              <h3 className="mt-2 font-semibold text-slate-950">{f.name}</h3>
              <p className="mt-1 text-sm capitalize text-slate-600">{[f.shape, f.color, f.material].filter(Boolean).join(' · ')}</p>
              <p className="mt-2 text-sm text-slate-700">{f.reason}</p>
            </li>
          })}
        </ul>
        <p className="mt-4 text-sm text-slate-700">{preparedOnly ? 'Use the demo portrait below to refine this selection and continue to prepared previews.' : 'For a prepared comparison, enable the preview filter and search again.'}</p>
      </>}
    </section>
  )
}
