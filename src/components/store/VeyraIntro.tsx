'use client'

import Image from '@/components/seo/PublicMediaImage'
import type { Brief, advise } from '@/modules/store/domain/veyra-advisor'
import css from './VeyraIntro.module.css'

type Props = {
  step: 2 | 3 | 4 | 5
  brief: Brief
  change: (brief: Brief) => void
  next: (step: number) => void
  advice: ReturnType<typeof advise>
  source: string
  busy: boolean
  error: string
  ask: () => void
}

const occasions = [
  ['work', 'At work', 'Meetings and video calls'],
  ['everyday', 'Every day', 'From coffee to errands'],
  ['social', 'Going out', 'Dinners and events'],
] as const

const impressions = [
  ['polished', 'Polished', 'Clean and structured'],
  ['approachable', 'Approachable', 'Warm and easygoing'],
  ['expressive', 'Expressive', 'Bold and distinctive'],
] as const

const settings = { work: 'For work', everyday: 'For everyday wear', social: 'For going out' }
const frames = {
  Rowan: { shape: 'Round', id: 'rowan', step: 6 },
  Lane: { shape: 'Rectangle', id: 'lane', step: 7 },
} as const

function Arrow() {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.55" fill="none" strokeLinejoin="round" strokeLinecap="round">
    <path d="M1 12h21m-6-6 6 6-6 6" />
  </svg>
}

function Sparkle() {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
    <path d="M10 1Q10.8 12 21 13Q11 14 10 24Q9 14 0 13Q9 12 10 1M19 0Q19 5 24 5Q19 5 19 10Q19 5 14 5Q19 5 19 0" />
  </svg>
}

function Accent({ children }: { children: string }) {
  return <span className={css.accent}>{children}
    <svg aria-hidden="true" viewBox="0 0 300 18" preserveAspectRatio="none">
      <path d="M4 14Q140 -3 296 11" stroke="#ffca30" strokeWidth="7" fill="none" strokeLinecap="round" />
    </svg>
  </span>
}

function Glasses({ name }: { name: keyof typeof frames }) {
  return <Image staticOnly src={`/assets/glasses-presets/${frames[name].shape.toLowerCase()}-classic.jpg`}
    width={1024} height={682} className={css.spec} alt="" />
}

export function VeyraIntro({ step, brief, change, next, advice, source, busy, error, ask }: Props) {
  const action = (target: number, label: string) => (
    <button type="button" className={css.cta} disabled={busy} onClick={() => next(target)}>
      {busy ? 'One moment…' : label} <Arrow />
    </button>
  )
  const notice = error && <div role="alert" className={css.alert}>{error}</div>

  if (step === 2) return (
    <main className={`${css.intro} ${css.welcome}`} aria-busy={busy}>
      <div className={css.hello}>
        {(['Lane', 'Rowan'] as const).map(name => (
          <div key={name} className={css.stack}>
            <Image staticOnly sizes="(max-width: 760px) 90vw, 608px" width={1536} height={1024} className={css.model}
              src="/assets/demo/veyra-hero.webp" alt={`Campaign model in ${frames[name].shape.toLowerCase()} frames`} />
            <div className={css.tag}><Glasses name={name} />{name}</div>
          </div>
        ))}
      </div>
      <div className={css.copy}>
        <div className={css.flag}><Sparkle />Veyra AI Stylist</div>
        <h1>Let’s find your<br /><Accent>everyday pair.</Accent></h1>
        <p>Tell me when you’ll wear your glasses and how you want to look. I’ll help you decide between two shapes.</p>
        <div className={css.info}>
          <b>No photo needed</b>
          <p>Compare two pre-made looks on the same demo model. These frames are samples only.</p>
        </div>
        {notice}
        {action(3, 'Let’s get started')}
        <div className={css.fine}>Your private session uses a temporary demo portrait.</div>
      </div>
    </main>
  )

  const setting = settings[brief.occasion]
  const links = (
    <div className={css.links}>
      <button type="button" disabled={busy} onClick={() => next(step === 4 ? 3 : 4)}>
        {step === 4 ? 'Change occasion' : 'Edit my answers'}
      </button>
      <button type="button" disabled={busy} onClick={ask}>Describe your style</button>
    </div>
  )

  if (step === 3 || step === 4) {
    const isStyle = step === 4
    const key = isStyle ? 'impression' : 'occasion'
    const options = isStyle ? impressions : occasions
    return (
      <main className={`${css.intro} ${css.quiz}`} aria-busy={busy}>
        <div className={css.center}>
          <div className={css.mini}>QUESTION {step - 2} OF 2</div>
          <h1 id="veyra-question">{isStyle
            ? <>How do you want to <Accent>come across?</Accent></>
            : <>Where will you <Accent>wear them most?</Accent></>}
          </h1>
          <p>{isStyle ? setting + ', think about the first impression you want to make.' : 'Pick the setting that comes to mind first.'}</p>
          {isStyle && source && <div role="status" className={css.fine}>{source}</div>}
        </div>
        <fieldset key={key} disabled={busy} aria-labelledby="veyra-question" className={css.tiles}>
          {options.map(([value, label, sub]) => {
            const selected = brief[key] === value
            return (
              <label key={value} className={css.tile}>
                <input type="radio" name={key} value={value} checked={selected} onChange={() => change({ ...brief, [key]: value })} />
                <span className={`${css.scene} ${isStyle ? css.bottom : ''}`} />
                <span className={css.choice}><b>{label}</b><span>{sub}</span></span>
                <span className={css.radio} aria-hidden="true">
                  {selected && <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 10-11" /></svg>}
                </span>
              </label>
            )
          })}
        </fieldset>
        <div className={css.end}>
          {notice}
          {action(step + 1, isStyle ? 'See my picks' : 'Next question')}
          {isStyle ? links : <div className={css.fine}>You can change your answers anytime.</div>}
        </div>
      </main>
    )
  }

  const ordered: Array<keyof typeof frames> = [advice.pick, advice.pick === 'Lane' ? 'Rowan' : 'Lane']
  return (
    <main className={`${css.intro} ${css.picks}`} aria-busy={busy}>
      <div className={css.center}>
        <div className={css.flag}><Sparkle />{setting} · {impressions.find(([value]) => value === brief.impression)?.[1]}</div>
        <h1>I’d start with <Accent>{advice.pick + '.'}</Accent></h1>
        <p>Both frames are black. The shape makes the difference.</p>
        {source && <div role="status" className={css.fine}>{source}</div>}
      </div>
      <div className={css.duo}>
        {ordered.map((name, index) => (
          <button key={name} type="button" className={css.pick} disabled={busy} onClick={() => next(frames[name].step)}>
            <span className={css.plate}>
              <span>{index ? 'Alternative' : 'Stylist’s pick'}</span>
              <Glasses name={name} />
            </span>
            <span className={css.details}>
              <span><b>{name}</b><small>{frames[name].shape}</small><Arrow /></span>
              <span>{advice[frames[name].id]}</span>
            </span>
          </button>
        ))}
      </div>
      <div className={css.end}>
        {notice}
        {action(frames[advice.pick].step, 'Preview both frames')}
        {links}
      </div>
      <div className={css.fine}>Only 2 of 10 sample frames have pre-made try-ons.</div>
    </main>
  )
}
