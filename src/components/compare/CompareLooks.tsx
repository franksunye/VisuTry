"use client"

/* eslint-disable @next/next/no-img-element */
import Image from "next/image"
import { useRef } from "react"
import { Download, ArrowUpRight, Loader2, X } from "lucide-react"
import type { BatchTaskStatus } from "@/lib/try-on/batch-types"
import { resultCopy } from "./result-copy"
import { downloadTryOn } from "@/components/try-on/ResultDisplay"
import s from "./CompareStudio.module.css"

interface LookTask {
  taskId: string
  status: BatchTaskStatus
  resultImageUrl?: string | null
  errorMessage?: string | null
  preset: { name: string; style: string }
}

function Look({ task, locale }: { task: LookTask; locale: string }) {
  const copy = resultCopy(locale)
  const dialog = useRef<HTMLDialogElement>(null)
  const image = task.status === "completed" && task.resultImageUrl
  const name = task.preset.name
  return (
    <article>
      {image ? (
        <button type="button" aria-label={`${copy.zoom} ${name}`} onClick={() => dialog.current?.showModal()}>
          <Image unoptimized fill loading="eager" src={image} alt={`${name} try-on result`} /><ArrowUpRight />
        </button>
      ) : (
        <div>
          {task.status === "failed" ? (
            <p className="p-3 text-sm text-red-700">{locale === "en" && task.errorMessage || copy.failed}</p>
          ) : (
            <p className="p-3 text-center text-sm"><Loader2 className="mx-auto mb-2 animate-spin" />
              {task.status === "queued" && locale === "en" ? "Queued" : copy.generating} {name}</p>
          )}
        </div>
      )}
      {image && (
        <dialog ref={dialog} aria-label={`${name} preview`}>
          <img src={image} alt={name} />
          <button type="button" aria-label={copy.close} onClick={() => dialog.current?.close()}><X /></button>
        </dialog>
      )}
      <div>
        <p>{name}
          {name !== task.preset.style && <span className="block text-xs font-normal text-slate-600">{task.preset.style}</span>}
        </p>
        {image && (
          <button type="button" aria-label={`${copy.download} ${name}`} onClick={() => downloadTryOn(image, task.taskId)}>
            <Download size={18} />
          </button>
        )}
      </div>
    </article>
  )
}

export function CompareLooks({ tasks, locale = "en", report = false }: {
  tasks: LookTask[]
  locale?: string
  report?: boolean
}) {
  return (
    <div className={report ? `${s.looks} ${s.reportLooks}` : s.looks}>
      {tasks.map(task => <Look key={task.taskId} task={task} locale={locale} />)}
    </div>
  )
}
