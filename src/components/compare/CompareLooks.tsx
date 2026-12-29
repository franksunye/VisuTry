"use client"

/* eslint-disable @next/next/no-img-element */
import { useRef } from "react"
import { Download, ArrowUpRight, Loader2, X } from "lucide-react"
import type { BatchTask, BatchTaskPreset } from "@/lib/try-on/batch-types"
import { downloadTryOn } from "@/components/try-on/ResultDisplay"
import s from "./CompareStudio.module.css"

function Look({ task }: { task: BatchTask<BatchTaskPreset> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const image = task.status === "completed" && task.resultImageUrl
  const name = task.preset.name
  return (
    <article>
      {image ? (
        <button type="button" aria-label={`Enlarge ${name}`} onClick={() => dialog.current?.showModal()}>
          <img src={image} alt={`${name} try-on result`} /><ArrowUpRight />
        </button>
      ) : (
        <div>
          {task.status === "failed" ? (
            <p className="p-3 text-sm text-red-700">{task.errorMessage || "Generation failed"}</p>
          ) : (
            <p className="p-3 text-center text-sm"><Loader2 className="mx-auto mb-2 animate-spin" />
              {task.status === "queued" ? "Queued" : "Generating"} {name}</p>
          )}
        </div>
      )}
      {image && (
        <dialog ref={dialog} aria-label={`${name} preview`}>
          <img src={image} alt={name} />
          <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}><X /></button>
        </dialog>
      )}
      <div>
        <p>{name}
          {name !== task.preset.style && <span className="block text-xs font-normal text-slate-600">{task.preset.style}</span>}
        </p>
        {image && (
          <button type="button" aria-label={`Download ${name}`} onClick={() => downloadTryOn(image, task.taskId)}>
            <Download size={18} />
          </button>
        )}
      </div>
    </article>
  )
}

export function CompareLooks({ tasks }: { tasks: BatchTask<BatchTaskPreset>[] }) {
  return <div className={s.looks}>{tasks.map((task) => <Look key={task.taskId} task={task} />)}</div>
}
