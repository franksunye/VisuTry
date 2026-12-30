'use client'

import { useState } from 'react'
import Image from '@/components/seo/PublicMediaImage'
import { useSampleReady } from '@/components/consumer/useSampleReady'
import { sampleCopy } from './sampleCopy'

const looks = ['amber', 'noir', 'wire', 'rose'] as const
type Look = typeof looks[number] | 'self'

export function PortraitSample({
  locale, initial = 'amber', priority = false, advisor = false, home = false,
}: {
  locale: string
  initial?: Look
  priority?: boolean
  advisor?: boolean
  home?: boolean
}) {
  const t = sampleCopy(locale)
  const ready = useSampleReady()
  const [active, setActive] = useState<Look>(initial)
  return (
    <figure className="mx-auto w-full min-w-0 max-w-[490px] overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <Image
        src={`/assets/consumer15/${active}.webp`} alt={`${t.example} · ${t[active]}`}
        staticOnly
        sizes={home ? '(min-width: 568px) 488px, calc(100vw - 76px)' : '(min-width: 522px) 488px, calc(100vw - 34px)'}
        priority={priority} width={768} height={768}
        className="aspect-square w-full"
      />
      <figcaption className="p-4">
        <p className="mb-3 text-sm font-semibold text-slate-900" aria-live="polite">
          {t.example} · {t[active]}
        </p>
        <div className="grid grid-cols-5 gap-2" role="group" aria-label={t.example}>
          {(['self', ...looks] as const).map(id => (
            <button
              key={id} type="button" disabled={!ready} aria-label={t[id]}
              aria-pressed={id === active} onClick={() => setActive(id)}
              className="overflow-hidden rounded-xl ring-offset-2 hover:ring-2 hover:ring-slate-300 focus-visible:outline-offset-4 aria-pressed:ring-2 aria-pressed:ring-blue-700"
            >
              <Image src={`/assets/consumer15/${id}.webp`} alt="" width={768} height={768}
                staticOnly sizes="85px" className="w-full" />
            </button>
          ))}
        </div>
        {advisor && <p className="mt-4 text-sm leading-6 text-slate-700">{t.shape}</p>}
      </figcaption>
    </figure>
  )
}

export function CompareGrid({ locale }: { locale: string }) {
  const t = sampleCopy(locale)
  return (
    <div className="mx-auto grid max-w-[680px] grid-cols-2 gap-2">
      {looks.map(id => (
        <figure key={id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <Image src={`/assets/consumer15/${id}.webp`} alt={`${t.example} · ${t[id]}`} width={768} height={768} staticOnly sizes="(min-width: 720px) 334px, calc(50vw - 22px)" className="w-full" />
          <figcaption className="p-2 text-center text-sm font-semibold text-slate-900">{t[id]}</figcaption>
        </figure>
      ))}
    </div>
  )
}
