/* eslint-disable @next/next/no-img-element */
import { ArrowRight, Check, Eye, Info, Upload } from 'lucide-react'
import type { CSSProperties } from 'react'
import {
  themes,
  resolved,
  palette,
  type Design,
  type DesignState,
  type DesignVersion,
  type ThemeId,
} from '@/modules/merchant/domain/store-design'
import css from './Studio.module.css'
import { themeCopy } from './ThemeStore'

export const panelNames = ['Themes', 'Brand', 'Homepage', 'Assets', 'History'] as const
export type Section = (typeof panelNames)[number]
type EditKey = 'focus' | 'headline' | 'body' | 'name'
const ordered: ThemeId[] = ['B', 'A', 'C']
const imageTitles = { A: 'Evening light', B: 'In good company', C: 'In profile' }

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="round"
    >
      <path d="M2 7C3 18 9 21 12 12C15 21 21 18 22 7C17 6 14 8 12 12C10 8 7 6 2 7Z" />
    </svg>
  )
}

export function Thumbnail({ theme, name, image }: { theme: ThemeId; name: string; image?: string }) {
  return (
    <div className={`${css.shot} ${css[theme]}`}>
      <img src={image || themes[theme].image} alt="" draggable={false} loading="lazy" />
      <span>{name}</span>
    </div>
  )
}

type PanelProps = {
  section: Section
  draft: Design
  storeName: string
  state: DesignState
  active: boolean
  locked: boolean
  revision: DesignVersion | null
  files: string[]
  navigate: (s: Section) => void
  patch: (changes: Partial<Design>, group?: EditKey) => void
  endEdit: () => void
  upload: (kind: 'logo' | 'hero') => void
  preview: (v: DesignVersion) => void
  restore: (v: DesignVersion) => void
}

function localDate(time: string) {
  const date = new Date(time)
  return Number.isFinite(date.valueOf())
    ? date.toLocaleString('en', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : time
}

export function StudioPanel({
  section,
  draft,
  storeName,
  state,
  active,
  locked,
  revision,
  files,
  navigate,
  patch,
  endEdit,
  upload,
  preview,
  restore,
}: PanelProps) {
  const current = state.versions[0],
    d = resolved(draft, storeName),
    theme = themes[draft.t]
  const release = state.syncPending ? 'Syncing' : active ? 'Live' : 'Current'
  const reset = (key: 'ink' | 'font' | 'hero' | 'headline' | 'body') =>
    draft[key] && (
      <button
        type="button"
        className={css.link}
        disabled={locked}
        aria-label={`Use default ${key}`}
        onClick={() => patch({ [key]: '', ...(key === 'hero' ? { focus: 50 } : {}) })}
      >
        Use default
      </button>
    )
  function field(key: 'name' | 'headline' | 'body', label: string, placeholder: string, maxLength: number) {
    const shared = {
      id: 'design-' + key,
      disabled: locked,
      value: draft[key],
      maxLength,
      placeholder,
      onBlur: endEdit,
    }
    return (
      <div className={css.field}>
        <div>
          <label htmlFor={shared.id}>{label}</label>
          {key !== 'name' && reset(key)}
        </div>
        {key === 'name' ? (
          <input {...shared} type="text" autoComplete="off" onChange={(e) => patch({ name: e.target.value }, key)} />
        ) : (
          <textarea
            rows={3}
            {...shared}
            onChange={(e) => patch({ [key]: e.target.value.replace(/[\t\r\n]+/g, ' ') }, key)}
          />
        )}
        <small className={css.counter}>
          {draft[key].length} / {maxLength}
        </small>
      </div>
    )
  }

  if (section === 'Themes')
    return (
      <>
        <h2>Themes</h2>
        <p>Choose a look for your store. Your custom edits travel with you.</p>
        <div className={css.themes}>
          {ordered.map((k) => (
            <button
              type="button"
              key={k}
              className={`${css.theme} ${draft.t === k ? css.picked : ''}`}
              aria-label={themes[k].name}
              aria-pressed={draft.t === k}
              onClick={() => patch({ t: k })}
              disabled={locked}
            >
              <Thumbnail theme={k} name={d.name} />
              <div className={css.meta}>
                <div>
                  <b>{themes[k].name}</b>
                  {current?.v.t === k && <small className={css.live}>{release}</small>}
                </div>
                <small>{themes[k].tag}</small>
              </div>
              <span className={css.tick}>{draft.t === k && <Check size={15} />}</span>
            </button>
          ))}
        </div>
        <h4>Theme details</h4>
        <div className={css.details}>
          <span style={{ background: theme.ink }} />
          <span className={css[theme.font]}>Aa</span>
          <div>
            {theme.name}
            <small>
              {theme.font === 'Serif' ? 'Editorial serif' : theme.font === 'Sans' ? 'DM Sans' : 'Bold display'} · v1.0
            </small>
          </div>
        </div>
        <button className={css.next} type="button" onClick={() => navigate('Brand')}>
          {locked ? 'Brand identity' : 'Customize brand'} <ArrowRight size={16} />
        </button>
      </>
    )
  if (section === 'Brand')
    return (
      <>
        <h2>Brand identity</h2>
        <p>These changes apply to this storefront only.</p>
        {field('name', 'Display name', storeName, 28)}
        <h4>Store logo</h4>
        <div className={`${css.setlogo} ${css[d.t]}`} style={{ '--accent': d.ink } as CSSProperties}>
          <span className={css.word}>
            {d.logo ? (
              <img className={css.uploaded} alt={d.name} src={d.logo} />
            ) : (
              <>
                {d.t === 'B' && <Mark />}
                <bdi className={d.name.length > 10 ? css.longword : ''}>{d.name}</bdi>
              </>
            )}
          </span>
        </div>
        <div className={css.pair}>
          <button type="button" className={css.light} disabled={locked} onClick={() => upload('logo')}>
            <Upload size={15} />
            {d.logo ? 'Replace logo' : 'Upload logo'}
          </button>
          {d.logo && (
            <button type="button" className={css.link} disabled={locked} onClick={() => patch({ logo: '' })}>
              Use text
            </button>
          )}
        </div>
        <h4>Accent color {reset('ink')}</h4>
        <div className={css.swatches}>
          {Object.entries(palette).map(([color, name]) => (
            <button
              type="button"
              key={color}
              title={name}
              aria-label={name}
              aria-pressed={d.ink === color}
              className={d.ink === color ? css.selected : ''}
              disabled={locked}
              onClick={() => patch({ ink: color })}
            >
              <span style={{ background: color }}>{d.ink === color && <Check size={16} />}</span>
            </button>
          ))}
        </div>
        <small>
          {Object.entries(palette).find(([c]) => c === d.ink)?.[1] || theme.name + ' default'} · {d.ink}
        </small>
        <h4>Headline font {reset('font')}</h4>
        <div className={css.fonts}>
          {(['Sans', 'Serif', 'Display'] as const).map((font) => (
            <button
              type="button"
              key={font}
              className={d.font === font ? css.selected : ''}
              aria-label={font}
              aria-pressed={d.font === font}
              disabled={locked}
              onClick={() => patch({ font })}
            >
              <b className={css[font]}>Aa</b>
              {font}
            </button>
          ))}
        </div>
      </>
    )
  if (section === 'Homepage')
    return (
      <>
        <h2>Homepage</h2>
        <p>Style the first thing shoppers see.</p>
        <h4>Hero image {reset('hero')}</h4>
        <button type="button" className={css.heroedit} onClick={() => navigate('Assets')}>
          <img src={d.hero} alt="" style={{ objectPosition: `${d.focus}% center` }} />
          <span>{locked ? 'View images' : 'Change image'}</span>
        </button>
        <div className={css.range}>
          <label htmlFor="design-focus">Horizontal focus</label>
          <input
            type="range"
            id="design-focus"
            min={0}
            max={100}
            disabled={locked}
            value={draft.focus}
            onBlur={endEdit}
            onChange={(e) => patch({ focus: e.target.valueAsNumber }, 'focus')}
          />
        </div>
        {field('headline', 'Headline', theme.headline, 54)}
        {field('body', 'Description', themeCopy({ ...draft, body: '' }, storeName), 145)}
        <div className={css.notice}>
          <Info size={16} />
          <span>Leave a field empty to use the theme’s copy.</span>
        </div>
      </>
    )
  if (section === 'Assets') {
    const assets = [
      ...new Set([...files, draft.hero, state.draft.hero, ...state.versions.map((v) => v.v.hero)]),
    ].filter((v) => v && !ordered.some((k) => k === v))
    const images = [
      ...assets.map((url, i) => ({ id: url, url, title: 'Store image ' + (i + 1) })),
      ...(['A', 'B', 'C'] as const).map((id) => ({ id, url: themes[id].image, title: imageTitles[id] })),
    ]
    return (
      <>
        <h2>Brand assets</h2>
        <p>Choose a hero for this store. Save the draft to keep your selection.</p>
        <button className={css.next} type="button" disabled={locked} onClick={() => upload('hero')}>
          <Upload size={16} /> Add hero image
        </button>
        <p className={css.help}>JPG, PNG or static WebP up to 4 MB. Landscape, at least 640 px wide.</p>
        <h4>Hero library</h4>
        <div className={css.library}>
          {images.map(({ id, url, title }) => (
            <button
              type="button"
              key={id}
              aria-pressed={d.hero === url}
              className={d.hero === url ? css.selected : ''}
              disabled={locked}
              onClick={() => {
                patch({ hero: id, focus: 50 })
                navigate('Homepage')
              }}
            >
              <img src={url} loading="lazy" alt="" />
              <span>
                {title}
                {d.hero === url && <Check size={17} />}
              </span>
            </button>
          ))}
        </div>
      </>
    )
  }
  return (
    <>
      <h2>Version history</h2>
      <p>
        {current
          ? 'Preview an earlier version, then restore it as a private draft.'
          : 'Your first published theme will appear here.'}
      </p>
      {state.versions.map((v) => {
        const item = resolved(v.v, storeName)
        return (
          <div key={v.n} className={`${css.rev} ${revision?.n === v.n ? css.sel : ''}`}>
            <div>
              <b>Version {v.n}</b>
              {v.n === current.n && <small className={css.live}>{release}</small>}
            </div>
            <small>
              <time suppressHydrationWarning dateTime={v.time}>
                {localDate(v.time)}
              </time>{' '}
              · {themes[v.v.t].name}
            </small>
            <Thumbnail theme={v.v.t} name={item.name} image={item.hero} />
            <div className={css.pair}>
              <button
                type="button"
                className={css.light}
                onClick={() => preview(v)}
                aria-label={`Preview version ${v.n}`}
              >
                <Eye size={15} /> Preview
              </button>
              {v.n !== current.n && (
                <button
                  type="button"
                  className={css.link}
                  disabled={locked}
                  onClick={() => restore(v)}
                  aria-label={`Restore version ${v.n}`}
                >
                  Restore
                </button>
              )}
            </div>
          </div>
        )
      })}
    </>
  )
}
