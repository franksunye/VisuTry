'use client'

import { historyCopy } from './historyCopy'
import { accountCopy } from './accountCopy'

import { useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Download, ExternalLink, Info, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { TryOnThumbnail } from '@/components/OptimizedImage'
import { localizedPath } from '@/lib/localized-path'
import { getTryOnDownloadFilename } from '@/lib/tryon-download'
import { Action, displayDate, itemName, type TryOnRecord } from './AccountUI'
import styles from './Account.module.css'

interface TryOnHistoryListProps {
  tasks: TryOnRecord[]
  currentPage: number
  totalPages: number
  currentStatus: string
  onDeleted: () => void
}

export function TryOnHistoryList({ tasks, currentPage, totalPages, currentStatus, onDeleted }: TryOnHistoryListProps) {
  const locale = useParams<{ locale: string }>().locale
  const t = accountCopy(locale)
  const h = historyCopy(locale)
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState<TryOnRecord>()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const pageUrl = (page: number) => localizedPath(locale, `/dashboard/history?status=${currentStatus}&page=${page}`)

  async function handleDelete() {
    if (!selected || deleting) return
    setDeleting(true)
    setError('')
    try {
      const response = await fetch(`/api/try-on/${selected.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error()
      dialog.current?.close()
      if (tasks.length === 1 && currentPage > 1) router.replace(pageUrl(currentPage - 1))
      else onDeleted()
    } catch {
      setError(h.deleteError)
    } finally {
      setDeleting(false)
    }
  }

  async function handleDownload(task: TryOnRecord) {
    if (!task.resultImageUrl) return
    setError('')
    try {
      const response = await fetch(task.resultImageUrl)
      if (!response.ok) throw new Error()
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = getTryOnDownloadFilename(task.id, blob.type)
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError(h.downloadError)
    }
  }

  if (!tasks.length) {
    const firstVisit = currentStatus === 'all' && currentPage === 1
    return (
      <div className={styles.blank}>
        <h3>{currentPage > 1 ? t.noMore : firstVisit ? t.empty : locale === 'en' ? `No ${currentStatus} try-ons.` : t.noMore}</h3>
        <p>{firstVisit ? t.tip : t.changeFilter}</p>
        {firstVisit ? <Action href={localizedPath(locale, '/try-on/glasses')}>{t.tryGlasses}</Action>
          : <Action href={localizedPath(locale, '/dashboard/history')}>{t.showAll}</Action>}
      </div>
    )
  }

  return (
    <>
      {error && !selected && <p role="alert">{error}</p>}
      <div className={styles.pair}>
        {tasks.map((task, index) => {
          const status = task.status.toLowerCase()
          const canOpenResult = status === 'completed' && !!task.resultImageUrl
          const share = localizedPath(locale, `/share/${task.id}`)
          const name = itemName(task, locale)
          const date = displayDate(task.createdAt, locale)
          const image = (
            <TryOnThumbnail src={task.resultImageUrl || task.userImageUrl}
              alt={`${name} · ${date}`} index={index} />
          )
          return (
            <article key={task.id} className={styles.look}>
              <div className={styles.photo}>
                {canOpenResult ? <Link href={share}>{image}</Link> : image}
                <span>{t.status(status)}</span>
              </div>
              <div className={styles.caption}>
                <div><b>{name}</b><p>{date}</p></div>
                <div className={styles.controls}>
                  {canOpenResult && (
                    <>
                      <button aria-label={h.download} title={h.download} onClick={() => handleDownload(task)}>
                        <Download size={19} />
                      </button>
                      <Link href={share} aria-label={h.share} title={h.share}><ExternalLink size={19} /></Link>
                    </>
                  )}
                  <button aria-label={h.remove} title={h.remove} onClick={() => {
                    setSelected(task)
                    setError('')
                    dialog.current?.showModal()
                  }}><Trash2 size={19} /></button>
                </div>
              </div>
              {status === 'failed' && task.errorMessage && <p className={styles.failure}>{task.errorMessage}</p>}
            </article>
          )
        })}
      </div>
      {totalPages > 1 && (
        <nav className={styles.pages} aria-label={locale === 'en' ? 'History pages' : t.history}>
          {currentPage > 1 && <Link aria-label={h.previous} href={pageUrl(currentPage - 1)}><ChevronLeft /></Link>}
          <span>{locale === 'en' ? `Page ${currentPage} of ${totalPages}` : `${currentPage} / ${totalPages}`}</span>
          {currentPage < totalPages && <Link aria-label={h.next} href={pageUrl(currentPage + 1)}><ChevronRight /></Link>}
        </nav>
      )}
      <p className={styles.note}><Info size={18} aria-hidden />{h.hint}</p>

      <dialog className={styles.dialog} ref={dialog} aria-labelledby="delete-title"
        onCancel={event => { if (deleting) event.preventDefault() }}
        onClose={() => { setSelected(undefined); setError('') }}>
        {selected && (
          <div className={styles.photo}>
            <TryOnThumbnail src={selected.resultImageUrl || selected.userImageUrl} />
            <span>{displayDate(selected.createdAt, locale, false)} · {itemName(selected, locale)}</span>
          </div>
        )}
        <h2 id="delete-title">{h.confirm}</h2>
        <p>{h.warning}</p>
        {error && <p role="alert">{error}</p>}
        <div className={styles.choices}>
          <button className={styles.action} disabled={deleting} onClick={() => dialog.current?.close()}>{h.keep} <Check size={18} /></button>
          <button className={styles.link} disabled={deleting} onClick={handleDelete}>{deleting ? h.deleting : h.deleteRecord}</button>
          {selected?.resultImageUrl && selected.status.toLowerCase() === 'completed' && (
            <button className={styles.link} disabled={deleting} onClick={() => handleDownload(selected)}>
              {h.downloadFirst} <Download size={16} />
            </button>
          )}
        </div>
      </dialog>
    </>
  )
}
