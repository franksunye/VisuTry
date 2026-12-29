'use client'

import Image from 'next/image'
import { useRef, useState } from 'react'
import type { Design, DesignFrame } from '@/modules/merchant/domain/store-design'
import { ThemeStore } from './ThemeStore'

interface Frame extends DesignFrame {
  details: string
  href?: string
  price: string | null
}

export function PublishedStore({
  design,
  storeName,
  frames,
  canTry,
}: {
  design: Design
  storeName: string
  frames: Frame[]
  canTry: boolean
}) {
  const [item, setItem] = useState<Frame>()
  const dialog = useRef<HTMLDialogElement>(null)
  function inspect(id: string) {
    const frame = frames.find((f) => f.id === id)
    if (frame) {
      setItem(frame)
      dialog.current?.showModal()
    }
  }
  function start() {
    const cta = document.querySelector<HTMLButtonElement>('[data-store-tryon]')
    if (cta && !cta.disabled) cta.click()
    else document.getElementById('interactive-shopping')?.scrollIntoView()
  }
  return (
    <>
      <ThemeStore
        design={design}
        storeName={storeName}
        frames={frames}
        onFrame={inspect}
        onStart={canTry ? start : undefined}
      />
      <dialog
        ref={dialog}
        aria-labelledby="frame-details"
        className="m-auto w-[min(440px,92vw)] rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
      >
        <form method="dialog" className="flex justify-end">
          <button className="min-h-11 px-3 text-sm font-semibold">Close ✕</button>
        </form>
        {item && (
          <>
            {item.imageUrl && (
              <Image
                src={item.imageUrl}
                unoptimized
                alt={item.name}
                width={450}
                height={300}
                className="h-44 w-full object-contain"
              />
            )}
            <h2 id="frame-details" className="break-words text-2xl font-bold">
              {item.name}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{item.details}</p>
            {item.price && <p className="mt-3 font-semibold">{item.price}</p>}
            {item.href && (
              <a
                className="mt-5 inline-flex min-h-11 items-center rounded-full bg-slate-950 px-6 font-semibold text-white"
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                View product ↗
              </a>
            )}
          </>
        )}
      </dialog>
    </>
  )
}
