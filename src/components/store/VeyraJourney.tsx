'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import { ArrowRight, Check, ChevronLeft, Download, Sparkles, X } from 'lucide-react'
import { advise, type Advice, type Brief } from '@/modules/store/domain/veyra-advisor'
import type { DemoJourneyProps } from './DemoStylistJourney'
import { stylistAvailable } from './veyra-client'
import { VeyraAdviceDialog } from './VeyraAdviceDialog'
import { VeyraIntro } from './VeyraIntro'
import { prepareLooks, type Looks } from './veyra-previews'
import { framePath, saveStyleCard, cardText } from './veyra-card'
import s from './VeyraJourney.module.css'

type Frame = keyof Looks
const names: Frame[] = ['Rowan', 'Lane']
const shape = (name: Frame) => name === 'Lane' ? 'Rectangle' : 'Round'
const preview = 'Pre-made model preview · Style only, not physical fit'
const other = (name: Frame) => name === 'Lane' ? 'Rowan' : 'Lane'

function Logo() {
  return <strong><svg aria-hidden="true" width="38" height="38" viewBox="0 0 24 24">
    <path d="M1 7c.5 10 9 14 11 5 2 9 10.5 5 11-5C19 6 15 7 12 12 9 7 5 6 1 7Z"
      stroke="currentColor" fill="none" strokeWidth="2.2" strokeLinejoin="round" />
  </svg>veyra</strong>
}
function Accent({children}:{children:ReactNode}) {
  return <span className={s.sw}>{children}<svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M4 14Q140 -3 296 11" stroke="#ffca30" strokeWidth="7" fill="none" strokeLinecap="round" />
  </svg></span>
}
function Glasses({name}:{name:Frame}) {
  return <Image unoptimized className={s.spec} src={framePath(name)} width={1024} height={682} alt="" />
}
function Tip({children}:{children:ReactNode}) {
  return <div className={s.flag}><Sparkles size={19} aria-hidden="true" />{children}</div>
}

export function VeyraJourney(props: DemoJourneyProps & {close:()=>void; advanced:()=>void}) {
  const { sessionId, starting, preparing, decisionResultToken, recommendations, close } = props
  const [step, setStep] = useState(2)
  const [brief, setBrief] = useState<Brief>({ occasion:'work', impression:'approachable' })
  const [advice, setAdvice] = useState(() => advise(brief))
  const [looks, setLooks] = useState<Looks | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conversation, setConversation] = useState<Advice | null>(null)
  const [available, setAvailable] = useState<boolean | null>(null)
  const [consent, setConsent] = useState(false)
  const [source, setSource] = useState('')
  const trail = useRef<number[]>([])
  const [updated, setUpdated] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const request = useRef<AbortController | null>(null)
  const batch = useRef('')
  const staged = useRef<Advice | null>(null)
  const pending = useRef<'start'|'apply'|'prepare'|null>(null)
  const waiting = starting || preparing || busy
  const isLane = step === 7 || step === 12 || step === 13
  const name: Frame = isLane ? 'Lane' : 'Rowan'
  const pick = advice.pick
  const compare = updated ? 11 : 8
  const stage = step < 5 ? 0 : step === 5 ? 1 : step < 8 ? 2 : step === 8 || step === 11 ? 3 : 4
  const quote = cardText(name, advice.brief.occasion)
  const use = advice.brief.occasion === 'work' ? 'work' : advice.brief.occasion === 'social' ? 'going out' : 'everyday wear'
  const fail = (message:string) => {
    pending.current = null
    staged.current = null
    setError(message)
    setBusy(false)
  }
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    root.current?.closest('[data-store-scroll]')?.scrollTo?.(0,0)
    root.current?.querySelector<HTMLElement>('h1')?.setAttribute('tabindex','-1')
    root.current?.querySelector<HTMLElement>('h1')?.focus({preventScroll:true})
    setDownloaded(false)
  }, [step])
  useEffect(() => {
    if (!error) return
    const alert = root.current?.querySelector<HTMLElement>('[role=alert]')
    // Keep the message and its adjacent retry button visible as a unit on small screens.
    alert?.scrollIntoView?.({ block: 'center' })
  }, [error])

  useEffect(() => {
    if (!conversation || available !== null || !sessionId) return
    const active = new AbortController()
    void stylistAvailable(active.signal).then(enabled => {
      if (!active.signal.aborted) setAvailable(enabled)
    })
    return () => active.abort()
  }, [conversation, available, sessionId])

  // Reuse the store's consent, original demo photo and server ranking lifecycle.
  // Only commit a new brief after the corresponding recommendation succeeds.
  useEffect(() => {
    if (!pending.current || starting || preparing) return
    if (props.error) return fail('We couldn’t prepare this session. Please retry or reopen the stylist.')
    if (pending.current === 'start' && sessionId) {
      pending.current = null
      setBusy(false)
      setStep(3)
    } else if (pending.current === 'apply' && props.filters?.preparedOnly) {
      pending.current = 'prepare'
      props.onPrepare()
    } else if (pending.current === 'prepare' && props.activeFilters === props.filters) {
      if (!decisionResultToken || props.limit < 2 || !props.merchant.experiencePolicy.compareEnabled ||
        !names.every(n => recommendations.some(f => f.name === 'VT ' + n && f.shape === shape(n).toLowerCase()))) {
        return fail('Both model previews are required. Please try again later or browse the collection.')
      }
      pending.current = null
      if (staged.current) setAdvice(staged.current)
      staged.current = null
      batch.current = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
      setUpdated(false)
      setLooks(null)
      setBusy(false)
      setStep(5)
    }
  }, [brief, decisionResultToken, preparing, props, recommendations, sessionId, starting])

  async function openLooks(target:number) {
    if (!sessionId || !decisionResultToken || request.current) return
    const controller = new AbortController()
    request.current = controller
    const timer = window.setTimeout(() => controller.abort(), 30000)
    setBusy(true)
    try {
      const images = await prepareLooks(props.merchant.slug, sessionId, decisionResultToken,
        batch.current, recommendations, controller.signal)
      if (!controller.signal.aborted) {
        trail.current = [5]
        setLooks(images)
        setStep(target)
      }
    } catch {
      setError('The model previews couldn’t load. Your picks are still here. Please retry.')
    } finally {
      window.clearTimeout(timer)
      request.current = null
      setBusy(false)
    }
  }

  function next(target:number) {
    if (waiting || pending.current) return
    setError('')
    if (target === 1) return close()
    if (target === 3 && !sessionId) {
      pending.current = 'start'
      setBusy(true)
      props.onStart()
      return
    }
    if (target === 5 && step === 4) {
      const choice = advise(brief, '', undefined, advice.memory)
      if (choice.blocked || choice.clarification) return setConversation(choice)
      if (props.activeFilters?.occasion === brief.occasion && props.activeFilters.impression === brief.impression
        && props.activeFilters.preparedOnly && batch.current) {
        setAdvice(choice)
        setUpdated(false)
        setStep(5)
        return
      }
      staged.current = choice
      pending.current = 'apply'
      setBusy(true)
      props.onApply({...brief, preparedOnly:true})
      return
    }
    if (target === 4 && step === 5) setBrief(advice.brief)
    if ((target === 6 || target === 7) && !looks) return void openLooks(target)
    if (target === 5) trail.current = []
    if (stage === 2 || (stage === 3 && (target === 6 || target === 7)) || (step === 5 && target > 5)) {
      if (target !== step && target !== 5) trail.current = [...trail.current.slice(-19), step]
    }
    setStep(target)
  }

  function goBack() {
    if (waiting) return
    if (stage === 2 || stage === 3) {
      const prior = trail.current.pop() ?? 5
      setStep(prior === 8 || prior === 11 ? compare : prior)
      return
    }
    next(step === 9 || step === 12 ? compare : step - 1)
  }

  function applyAdvice(result: Advice, responseSource = '') {
    if (result.blocked || result.clarification || result.explanation) return setConversation(result)
    setBrief(result.brief)
    setAdvice(result)
    setSource(responseSource)
    setUpdated(true)
    if (stage === 3) setStep(11)
    setConversation(null)
  }

  function ask() {
    const current = step === 4 ? advise(brief, '', undefined, advice.memory) : advice
    setConversation(current)
  }

  async function save() {
    if (busy || !looks) return
    setError('')
    setBusy(true)
    try {
      await saveStyleCard(name, looks[name], quote)
      setDownloaded(true)
    } catch {
      setError('Download unavailable. Take a screenshot of your card or try again.')
    } finally { setBusy(false) }
  }

  const action = (to:number, text:string) => <button className={s.cta} onClick={() => next(to)}>{text}<ArrowRight size={22}/></button>
  const link = (to:number, text:string) => <button className={s.link} onClick={() => next(to)}>{text}</button>
  const photo = (n:Frame) => looks && <Image unoptimized className={s.model} width={1122} height={1402}
    src={looks[n]} alt={'Pre-made preview of ' + n + ' on the demo model'} onError={()=>{
      setLooks(null)
      setStep(5)
      setError('This preview has expired. Retry to reload both looks.')
    }} />
  const nextName = other(name)
  return <div className={s.root} ref={root} data-veyra-step={step}>
    <div className={s.band}>Demo store &nbsp; · &nbsp; Not for sale &nbsp; · &nbsp; Pre-made try-ons</div>
    <header>
      <button disabled={waiting} aria-label="Back" onClick={goBack}><ChevronLeft size={22}/><span>Back</span></button>
      <Logo />
      <button aria-label="Close stylist" onClick={close}><span>Close</span><X size={22}/></button>
    </header>
    {step > 2 && <div className={s.steps} aria-label="Stylist progress">
      {['Style','Picks','Try-on','Compare','Choice'].map((label,i)=>
        <div key={label} aria-current={i===stage?'step':undefined} className={i===stage?s.active:i<stage?s.done:''}><i/>{label}</div>)}
    </div>}
    {step <= 5 && <VeyraIntro step={step as 2|3|4|5} brief={brief} change={value => { setBrief(value); setSource('') }} next={next} advice={advice} source={source}
      busy={waiting} error={error} ask={ask} />}
    {step===3 && <button className={s.answer} disabled={waiting} onClick={props.advanced}>Explore advanced frame filters</button>}
    {step>5 && error && <p role="alert" className={s.alert}>{error}</p>}
    {stage === 2 && <main className={s.stage+' '+s.try}>
      <div className={s.shot}>{photo(name)}<span className={s.tag}>Model preview</span><span className={s.cnt}>{isLane?2:1} / 2</span></div>
      <div className={s.copy}>
        <div className={s.switch}>{names.map((n,i)=><button key={n} aria-pressed={n===name} className={n===name?s.on:''} onClick={()=>next(i+6)}>
          <Glasses name={n}/>{n}</button>)}</div>
        <div className={s.mini}>{pick===name?'STYLIST’S PICK':'THE ALTERNATIVE'}</div><h1>{name}</h1>
        <div className={s.shape}><i/> Black <span>·</span> {shape(name)}</div>
        <div className={s.tip}><Tip>Look closer</Tip><p>{isLane
          ? 'Follow the straight top edge. It draws attention to the eyes. The defined corners make Lane feel more formal.'
          : 'Notice the curve below the eyes. It echoes the model’s cheek line, giving a softer look than a straight lower rim.'}</p></div>
        {pick===name ? action(isLane?6:7,'See '+nextName+' next') : action(compare,'Compare side by side')}
        {pick===name ? link(compare,'Compare now') : link(isLane?6:7,'See '+nextName+' again')}
        <div className={s.fine}>{preview}</div>
      </div>
    </main>}
    {stage === 3 && <main className={s.stage+' '+s.compare}>
      <div className={s.twins}>{names.map((n,i)=><button key={n} onClick={()=>next(i+6)} aria-label={'Enlarge '+n} className={s.twin+' '+(pick===n?s.sel:'')}>
        {photo(n)}<span className={s.caption}><b>{n}</b>{pick===n && <i><Check size={17}/></i>}</span>
        <span className={s.description}>{i?'More definition':'Softer curves'}</span>
      </button>)}<div className={s.fine}>{preview}</div></div>
      <div className={s.copy} aria-live="polite"><Tip>{updated?'Updated advice':'Veyra AI Stylist'}</Tip>
        <h1>I’d pick <Accent>{pick}.</Accent></h1><p>{advice.reason}</p>
        {source && <div role="status" className={s.fine}>{source}</div>}
        <button className={s.pivot} onClick={() => applyAdvice(advise(brief, pick === 'Lane' ? 'softer' : 'sharper', pick, advice.memory))}>{pick==='Lane'?'I prefer a softer look':'I want a sharper look'}<ArrowRight size={21}/></button>
        {action(pick==='Lane'?12:9,'Choose '+pick)}
        <div className={s.pair}>{link(pick==='Lane'?9:12,'Choose '+other(pick)+' instead')}<button className={s.link} onClick={ask}>Ask the stylist</button></div>
      </div>
    </main>}
    {(step===9 || step===12) && <main className={s.stage+' '+s.final}>
      <div className={s.poster}>{photo(name)}<div className={s.strip}><Glasses name={name}/><div><b>{name}</b><p>Black · {shape(name)}</p></div><i><Check size={17}/></i></div></div>
      <div className={s.copy}><Tip>Your choice</Tip><h1><Accent>{name}</Accent> it is.</h1>
        <p>You chose {isLane?'a sharper outline':'a round silhouette'} for {use}. Look for {isLane?'a defined top edge and neat rectangular corners.':'round black rims with a gentle curve below the eyes.'}</p>
        <div className={s.info}><b>Try a similar pair in store</b><p>Show your style card to an optician. They can help you check the bridge, width and comfort.</p></div>
        {action(step+1,'View my style card')}{link(compare,'Compare again')}
        <div className={s.fine}>Sample frame only · Pre-made model preview</div>
      </div>
    </main>}
    {(step===10 || step===13) && <main className={s.stage+' '+s.card}>
      <div className={s.paper}><div className={s.paperhead}><Logo/><span>STYLE CARD</span></div>
        <div className={s.pcard}>{photo(name)}<section><Glasses name={name}/><b>VT {name}</b><p>Black · {shape(name)}</p></section></div>
        <div className={s.quotation}>{quote}</div><div className={s.tear}>Demo reference only · Pre-made model preview</div>
      </div>
      <div className={s.copy}><h1>Take it <Accent>with you.</Accent></h1>
        <p>Save this card to show an optician. Use it as a style reference when you try on frames.</p>
        <div className={s.checklist}><b>At your fitting</b>
          {['Check the bridge for pressure.','Smile and check for cheek contact.','Look down to check for slipping.'].map(t=><p key={t}><Check size={17}/>{t}</p>)}
        </div>
        <button className={s.cta} onClick={save} disabled={busy}><Download size={20}/>{downloaded?'Save again':'Save style card'}</button>
        {link(1,'Back to the collection')}
      </div>
    </main>}
    {conversation && <VeyraAdviceDialog
      sessionId={sessionId} brief={brief} initial={conversation} first={step === 5 ? pick : 'Rowan'}
      available={available === true} consent={consent} onConsent={setConsent}
      catalog={props.catalog} catalogBusy={props.catalogBusy} onRetryCatalog={props.onRetryCatalog}
      onApply={applyAdvice} onDismiss={() => setConversation(null)}
    />}
  </div>
}
