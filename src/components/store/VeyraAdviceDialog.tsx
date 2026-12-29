'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Image from 'next/image'
import { ArrowRight, ChevronLeft, Sparkles, X } from 'lucide-react'
import { publicMerchantImageUrl, shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'
import { advise, type Advice, type Brief } from '@/modules/store/domain/veyra-advisor'
import type { DemoJourneyProps } from './DemoStylistJourney'
import { clearStylistIntentCache, requestStylistIntent } from './veyra-client'
import s from './VeyraJourney.module.css'

type DialogProps = Pick<DemoJourneyProps, 'catalog' | 'catalogBusy' | 'onRetryCatalog' | 'sessionId'> & {
  brief: Brief
  initial: Advice
  first: Advice['pick']
  available: boolean
  consent: boolean
  onConsent: (value: boolean) => void
  onApply: (advice: Advice, source: string) => void
  onDismiss: () => void
}

export function VeyraAdviceDialog({
  brief, initial, first, available, consent, onConsent, onApply, onDismiss,
  sessionId, catalog, catalogBusy, onRetryCatalog,
}: DialogProps) {
  const consentDescription = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const [prompt, setPrompt] = useState('')
  const [message, setMessage] = useState('')
  const [answer, setAnswer] = useState(initial)
  const [gallery, setGallery] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [source, setSource] = useState('')
  const hasAnswer = Boolean(answer.explanation || answer.clarification)
  const excluded = answer.memory.excluded ?? []
  const pending = answer.memory.pending
  const share = available && consent && !!sessionId

  useEffect(() => {
    const panel = dialog.current
    panel?.showModal()
    return () => {
      request.current?.abort()
      panel?.close()
    }
  }, [])

  useEffect(() => {
    dialog.current?.scrollTo?.(0, 0)
    if (gallery) dialog.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }, [answer, gallery])

  function stop() {
    request.current?.abort()
    request.current = null
    setWaiting(false)
  }

  function dismiss() {
    stop()
    onDismiss()
  }

  // Keep the committed shortlist intact until the shopper resolves any conflicts.
  // Only text entered here with explicit consent can reach the optional service.
  async function respond(words: string, typed = false) {
    const text = words.trim()
    if (!text || request.current) return
    const memory = { ...answer.memory, first }
    const previous = initial.pick
    let result = advise(brief, text, previous, memory)
    let responseSource = 'On-device guidance'
    if (typed && share && sessionId && result.needsModel) {
      const active = new AbortController()
      request.current = active
      setWaiting(true)
      const reply = await requestStylistIntent({ sessionId, brief, previous, memory, text, typed, consent }, active.signal)
      if (active.signal.aborted || request.current !== active) return
      request.current = null
      setWaiting(false)
      if (reply) {
        result = advise(brief, text, previous, memory, reply.intent)
        responseSource = reply.intent.action === 'clarify' ? 'Kie.ai needs more detail.' : 'AI-assisted interpretation · Kie.ai'
        if (reply.cached) responseSource += ' (cached)'
      } else responseSource = 'Online help unavailable. I used on-device guidance.'
    }
    if (!result.explanation && !result.clarification && !result.blocked) {
      onApply(result, responseSource)
      return
    }
    setMessage(text)
    setPrompt('')
    setAnswer(result)
    if (result.openCatalog) setGallery(true)
    setSource(responseSource)
  }

  function resetExclusions() {
    setAnswer(advise(brief))
    setMessage('')
    setSource('')
  }

  return (
    <dialog ref={dialog} className={s.ask} aria-label={gallery ? 'Explore the collection' : 'Ask the stylist'}
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); if (gallery) setGallery(false); else dismiss() }}>
      <div className={s.dialogBar}>
        {gallery
          ? <button type="button" onClick={() => setGallery(false)}><ChevronLeft size={18}/>Back to stylist</button>
          : <span><Sparkles size={17}/>Veyra AI Stylist</span>}
        <button type="button" className={s.dismiss} onClick={dismiss} aria-label="Close conversation"><X size={20}/></button>
      </div>
      {gallery ? <div className={s.gallery}>
        <h2 tabIndex={-1}>Explore the collection</h2>
        <p>Sample frames only. Rowan and Lane have pre-made previews.</p>
        {catalogBusy ? <p role="status">Loading frames…</p> : !catalog.length ?
          <button type="button" className={s.cta} onClick={onRetryCatalog}>Retry loading the collection</button> :
          <ul>{catalog.map(frame => {
            const src = publicMerchantImageUrl(frame.imageUrl)
            return <li key={frame.id}>
              {src && <Image src={src} width={240} height={160} alt="" unoptimized={shouldBypassMerchantImageOptimization(src)} />}
              <b>{frame.name}</b><span>{frame.shape}</span>
            </li>
          })}</ul>}
        <button type="button" className={s.link} onClick={dismiss}>Back to my picks</button>
      </div> : <form onSubmit={event => { event.preventDefault(); void respond(prompt, true) }}>
        <h2>What matters to you?</h2>
        {!hasAnswer && <p>Tell me where you’ll wear them or ask how Rowan and Lane compare.</p>}
        {message && <p className={s.words} dir="auto">{message}</p>}
        {hasAnswer && <div className={s.reply}>
          <p role={answer.clarification ? 'alert' : 'status'}>{answer.clarification || answer.explanation}</p>
          {pending && !answer.blocked && <div className={s.decide}>
            <button type="button" disabled={waiting} onClick={() => void respond('The shape matters more')}>Frame shape</button>
            <button type="button" disabled={waiting} onClick={() => void respond('Prioritize the impression')}>Overall impression</button>
          </div>}
          {answer.browse && <button type="button" disabled={waiting} onClick={() => setGallery(true)} className={s.browse}>
            Browse the collection <ArrowRight size={18}/>
          </button>}
          {source && <small>{source}</small>}
        </div>}
        {!!excluded.length && <div className={s.excluded}><span>Ruled out · {excluded.join(' & ')}</span>
          <button type="button" disabled={waiting} onClick={resetExclusions}>Reset exclusions</button>
        </div>}
        <textarea aria-label="Your message" autoComplete="off" spellCheck={false}
          placeholder={hasAnswer ? 'Reply or ask another question' : 'I want to look professional, but not too formal.'}
          maxLength={400} value={prompt} readOnly={waiting} onChange={event => setPrompt(event.target.value)} />
        {available && sessionId ? <label className={s.consent}>
          <input type="checkbox" aria-label="Use Kie.ai" aria-describedby={consentDescription} checked={consent} onChange={event => {
            if (!event.target.checked) {
              stop()
              clearStylistIntentCache()
            }
            onConsent(event.target.checked)
          }} />
          <span id={consentDescription}>For this visit, let Kie.ai (third-party AI) read only my current message if this device can’t interpret my style or occasion. No photos. Omit personal details.</span>
        </label> : <small>Your messages stay on this device.</small>}
        <button type="submit" disabled={waiting || !prompt.trim()} className={s.cta}>
          {waiting ? 'Looking at your request…' : 'Update my style'} {!waiting && <ArrowRight size={19}/>}
        </button>
        <button type="button" className={s.link} onClick={dismiss}>{answer.explanation ? 'Back to my picks' : 'Cancel'}</button>
      </form>}
    </dialog>
  )
}
