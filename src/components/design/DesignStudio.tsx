'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Columns,
  History,
  Image as ImageIcon,
  Info,
  Layout,
  LayoutDashboard,
  Lock,
  Maximize,
  Monitor,
  Redo2,
  Smartphone,
  Type,
  Undo2,
  X,
} from 'lucide-react'
import {
  resolved,
  themes,
  type Design,
  type DesignAction,
  type DesignVersion,
} from '@/modules/merchant/domain/store-design'
import type { StudioProps } from './contract'
import { ThemeStore, themeCopy } from './ThemeStore'
import { Mark, StudioPanel, Thumbnail, panelNames, type Section } from './StudioPanels'
import '../store/VeyraFont.module.css'
import css from './Studio.module.css'

const headers = { Themes: LayoutDashboard, Brand: Type, Homepage: Layout, Assets: ImageIcon, History }
const fields = {
  t: 'Theme',
  name: 'Name',
  logo: 'Logo',
  ink: 'Color',
  font: 'Type',
  hero: 'Image',
  focus: 'Focal point',
  headline: 'Headline',
  body: 'Copy',
}
const keys = Object.keys(fields) as (keyof Design)[]
const equal = (a: Design, b: Design) => keys.every((k) => a[k] === b[k])
type Popup = 'review' | 'compare' | 'help' | DesignVersion

function IconButton({
  title,
  icon,
  press,
  selected,
  disabled = false,
}: {
  title: string
  icon: ReactNode
  press: () => void
  selected?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      aria-pressed={selected}
      disabled={disabled}
      className={`${css.icon} ${selected ? css.active : ''}`}
      onClick={press}
    >
      {icon}
    </button>
  )
}

function StudioDialog({
  title,
  children,
  actions,
  wide,
  busy,
  close,
}: {
  title: string
  children: ReactNode
  actions: ReactNode
  wide: boolean
  busy: boolean
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      className={`${css.dialog} ${wide ? css.comparison : ''}`}
      ref={dialog}
      aria-labelledby="design-review-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className={`${css.chrome} ${css.dialogtop}`}>
        <h2 id="design-review-title">{title}</h2>
        <IconButton icon={<X size={18} />} title="Close" press={close} disabled={busy} />
      </div>
      <div className={css.dialogcontent}>{children}</div>
      <div className={`${css.chrome} ${css.rowend}`}>{actions}</div>
    </dialog>
  )
}

export function DesignStudio({ initial, frames, storeName, active, canEdit, backHref, mutate, upload }: StudioProps) {
  const [state, setState] = useState(initial)
  const [draft, setDraft] = useState(initial.draft)
  const [history, setHistory] = useState<{ past: Design[]; future: Design[] }>({ past: [], future: [] })
  const [section, setSection] = useState<Section>('Themes')
  const [full, setFull] = useState(false)
  const [phone, setPhone] = useState(false)
  const [revision, setRevision] = useState<DesignVersion | null>(null)
  const [popup, setPopup] = useState<Popup | null>(null)
  const [files, setFiles] = useState<string[]>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const uploadKind = useRef<'hero' | 'logo'>('hero')
  const group = useRef('')
  const command = useRef<{ fingerprint: string; id: string } | null>(null)
  const locked = useRef(false)
  const drawer = useRef<HTMLElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const current = state.versions[0]
  const release = state.syncPending ? 'Syncing' : active ? 'Live' : 'Current'
  const dirty = !equal(state.draft, draft)
  const draftIsCurrent = !!current && equal(current.v, draft)
  const disabled = !canEdit || !!busy
  const shown = revision?.v || draft

  const display = (v: Design) => ({ ...resolved(v, storeName), body: themeCopy(v, storeName) })
  const published = current && display(current.v)
  const edited = display(draft)
  const changed = published ? keys.filter((k) => published[k] !== edited[k]) : []
  const versionLabel = revision?.n === current?.n ? release + ' version ' + current?.n : 'Version ' + revision?.n
  const status = revision
    ? versionLabel
    : dirty
      ? 'Unsaved draft'
      : draftIsCurrent
        ? 'Current design'
        : 'Private draft'

  useEffect(() => {
    if (!dirty && !busy) return
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', leave)
    return () => window.removeEventListener('beforeunload', leave)
  }, [dirty, busy])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3300)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    if (!full || popup) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFull(false)
        setRevision(null)
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [full, popup])
  useEffect(() => {
    if (drawer.current) drawer.current.scrollTop = 0
  }, [section])
  useEffect(() => {
    if (screen.current) screen.current.scrollTop = 0
  }, [section, revision, phone, full])
  function navigate(next: Section) {
    setSection(next)
    setRevision(null)
    setFull(false)
    group.current = ''
  }
  function openRevision(v: DesignVersion) {
    setRevision(v)
    setFull(true)
    setPopup(null)
  }
  function patch(values: Partial<Design>, editing = '') {
    if (disabled) return
    const next = { ...draft, ...values }
    if (equal(next, draft)) return
    if (!editing || group.current !== editing)
      setHistory((prev) => ({ past: [...prev.past.slice(-59), draft], future: [] }))
    group.current = editing
    setDraft(next)
    setRevision(null)
    setNotice('')
    const part = editing === 'body' ? 'body' : editing === 'headline' || values.font ? 'headline' : ''
    const node = screen.current
    if (!node) return
    if (part && window.matchMedia('(max-width:820px)').matches) {
      requestAnimationFrame(() => {
        const target = node.querySelector(`[data-design-part="${part}"]`)
        if (target)
          node.scrollTop +=
            target.getBoundingClientRect().top - node.getBoundingClientRect().top - node.clientHeight * 0.33
      })
    } else node.scrollTop = 0
  }
  function travel(undo: boolean) {
    const { past, future } = history
    const source = undo ? past : future
    if (!source.length || disabled) return
    group.current = ''
    setRevision(null)
    setDraft(source[source.length - 1])
    setHistory(
      undo
        ? { past: past.slice(0, -1), future: [...future, draft] }
        : { past: [...past, draft], future: future.slice(0, -1) },
    )
    if (screen.current) screen.current.scrollTop = 0
  }
  function begin(label: string) {
    if (!canEdit || locked.current) return false
    locked.current = true
    setBusy(label)
    setError('')
    setNotice('')
    return true
  }
  function finish() {
    locked.current = false
    setBusy('')
  }
  async function submit(action: DesignAction['action'], revisionNumber?: number) {
    if (
      !begin(
        action === 'publish'
          ? 'Publishing…'
          : action === 'sync'
            ? 'Syncing…'
            : action === 'restore'
              ? 'Restoring…'
              : 'Saving…',
      )
    )
      return
    try {
      const payload = {
        action,
        draftVersion: state.draftVersion,
        publishedVersion: current?.n || 0,
        ...(action === 'save' || action === 'publish' ? { design: draft } : {}),
        ...(action === 'restore' ? { revision: revisionNumber } : {}),
      }
      // Retry an interrupted command with the same key. Changing the edit or base creates a new command.
      const fingerprint = JSON.stringify(payload)
      if (command.current?.fingerprint !== fingerprint) command.current = { fingerprint, id: crypto.randomUUID() }
      const result = await mutate({ ...payload, requestId: command.current.id })
      command.current = null
      setState(result)
      if (action !== 'sync') {
        setDraft(result.draft)
        if (action === 'restore') {
          setHistory((prev) => ({ past: [...prev.past.slice(-59), draft], future: [] }))
          navigate('Themes')
        }
        if (action === 'publish') {
          setHistory({ past: [], future: [] })
          navigate('History')
        }
      }
      setNotice(
        result.syncPending
          ? 'Saved. Storefront refresh pending.'
          : action === 'save'
            ? 'Private draft saved'
            : action === 'restore'
              ? 'Restored as a private draft'
              : action === 'sync'
                ? 'Storefront refreshed'
                : active
                  ? 'Design published'
                  : 'Design saved. Store stays private.',
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to confirm this change. Check your connection and retry.')
    } finally {
      setPopup(null)
      finish()
    }
  }
  function browse(kind: 'hero' | 'logo') {
    uploadKind.current = kind
    fileInput.current?.click()
  }
  async function addImage(file: File) {
    if (!begin('Uploading…')) return
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4194304)
        throw Error('Use a PNG, JPG or WebP up to 4 MB.')
      const kind = uploadKind.current,
        url = await upload(kind, file)
      if (kind === 'hero') {
        setFiles((prev) => [url, ...prev])
        navigate('Homepage')
        patch({ hero: url, focus: 50 })
      } else {
        navigate('Brand')
        patch({ logo: url })
      }
      setNotice('Image added. Save your draft to keep it.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Image upload failed. Please try again.')
    } finally {
      finish()
    }
  }
  const restore = typeof popup === 'object' ? popup : null
  const review = popup === 'review'
  const compare = review || popup === 'compare'
  const close = () => setPopup(null)
  const secondary = (
    <button type="button" onClick={close} className={css.light} disabled={!!busy}>
      {compare ? 'Keep editing' : 'Cancel'}
    </button>
  )
  return (
    <div
      className={[css.studio, full && css.full, css['section' + section]].filter(Boolean).join(' ')}
      data-testid="design-studio"
    >
      <header className={`${css.chrome} ${css.head}`}>
        <div className={css.identity}>
          <a
            href={backHref}
            className={css.logo}
            aria-label="Return to merchant workspace"
            title="Return to merchant workspace"
          >
            <ArrowLeft size={16} className={css.back} />
            <Mark size={32} />
            <span>VisuTry</span>
          </a>
          <i />
          <b>Design Studio</b>
        </div>
        {canEdit ? (
          <div className={css.actions}>
            <span role="status" className={css.saved}>
              {busy ||
                (dirty ? (
                  'Unsaved edits'
                ) : (
                  <>
                    <Check size={16} />
                    {draftIsCurrent ? 'Up to date' : 'Private draft'}
                  </>
                ))}
            </span>
            <IconButton
              title="Undo"
              icon={<Undo2 size={18} />}
              disabled={disabled || !history.past.length}
              press={() => travel(true)}
            />
            <IconButton
              title="Redo"
              icon={<Redo2 size={18} />}
              disabled={disabled || !history.future.length}
              press={() => travel(false)}
            />
            <i />
            <button type="button" className={css.light} disabled={disabled || !dirty} onClick={() => submit('save')}>
              Save draft
            </button>
            <button
              type="button"
              className={css.solid}
              aria-label="Review and publish"
              disabled={disabled}
              onClick={() => setPopup('review')}
            >
              Publish <ChevronDown size={15} />
            </button>
          </div>
        ) : (
          <span className={css.readonly}>View only</span>
        )}
      </header>
      {error && (
        <div className={`${css.chrome} ${css.error}`} role="alert">
          <span>{error}</span>
          <IconButton title="Dismiss error" icon={<X size={16} />} press={() => setError('')} />
        </div>
      )}
      {state.syncPending && (
        <div className={`${css.chrome} ${css.pending}`} role="status">
          <span>Design saved. Storefront refresh pending.</span>
          {canEdit && (
            <button type="button" className={css.link} disabled={disabled} onClick={() => submit('sync')}>
              Retry sync
            </button>
          )}
        </div>
      )}
      <main className={css.workspace}>
        <nav className={`${css.chrome} ${css.rail}`} aria-label="Design tools">
          {panelNames.map((name) => {
            const Icon = headers[name]
            return (
              <button
                type="button"
                key={name}
                className={section === name ? css.chosen : ''}
                aria-pressed={section === name}
                onClick={() => navigate(name)}
              >
                <Icon size={21} />
                <span>{name}</span>
              </button>
            )
          })}
          <IconButton title="Design Studio help" icon={<Info size={18} />} press={() => setPopup('help')} />
        </nav>
        <aside ref={drawer} aria-label={section + ' settings'} className={`${css.drawer} ${css.chrome}`}>
          <div className={css.pad}>
            <StudioPanel
              {...{ section, draft, storeName, state, active, revision, files, navigate, patch }}
              locked={disabled}
              endEdit={() => {
                group.current = ''
              }}
              upload={browse}
              preview={openRevision}
              restore={setPopup}
            />
          </div>
        </aside>
        <section className={css.stage} aria-label="Storefront preview">
          <div className={`${css.bar} ${css.chrome}`}>
            <div className={css.storelabel}>
              <span className={css.stamp}>
                <Mark size={19} />
              </span>
              <b title={storeName}>{storeName}</b>
              <small>{active ? 'Store' : 'Draft'}</small>
            </div>
            <div className={css.device}>
              <IconButton
                title="Desktop preview"
                icon={<Monitor size={18} />}
                selected={!phone}
                press={() => setPhone(false)}
              />
              <IconButton
                title="Mobile preview"
                icon={<Smartphone size={18} />}
                selected={phone}
                press={() => setPhone(true)}
              />
            </div>
            <div className={css.tools}>
              <button
                type="button"
                className={css.subtle}
                title="Compare with current version"
                aria-label="Compare with current version"
                onClick={() => setPopup('compare')}
              >
                <Columns size={17} />
                <span>Compare</span>
              </button>
              <IconButton
                title={full ? 'Exit focus mode' : 'Focus preview'}
                icon={full ? <X size={18} /> : <Maximize size={18} />}
                press={() => {
                  setFull(!full)
                  setRevision(null)
                }}
              />
            </div>
          </div>
          <div className={`${css.chrome} ${css.statebar}`} role="status">
            <span className={`${css.dot} ${revision ? (revision.n === current?.n ? css.live : css.old) : ''}`} />
            {busy || status}
            <span>·</span>
            {themes[shown.t].name}
            {revision && (
              <button type="button" className={css.link} onClick={() => navigate(section)}>
                Return to editor
              </button>
            )}
          </div>
          <div className={css.canvas}>
            <div
              ref={screen}
              className={`${css.screen} ${phone ? css.phone : ''}`}
              tabIndex={0}
              role="region"
              aria-label="Store preview"
            >
              <ThemeStore key={revision?.n || 0} design={shown} storeName={storeName} frames={frames} />
            </div>
          </div>
          <div className={css.foot}>
            <Lock size={13} /> Private preview · No shopper session
          </div>
        </section>
      </main>
      <input
        hidden
        type="file"
        ref={fileInput}
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void addImage(f)
        }}
      />
      {notice && <output className={`${css.toast} ${css.on}`}>{notice}</output>}
      {popup && (
        <StudioDialog
          wide={compare}
          busy={!!busy}
          close={close}
          title={
            restore
              ? `Restore version ${restore.n}?`
              : review
                ? 'Review & publish'
                : compare
                  ? 'Compare designs'
                  : 'Design Studio'
          }
          actions={
            restore ? (
              <>
                {secondary}
                <button
                  className={css.solid}
                  type="button"
                  disabled={disabled}
                  onClick={() => submit('restore', restore.n)}
                >
                  {busy || 'Restore as draft'}
                </button>
              </>
            ) : review ? (
              <>
                {secondary}
                <button
                  className={css.solid}
                  type="button"
                  disabled={disabled || draftIsCurrent || state.syncPending}
                  onClick={() => submit('publish')}
                >
                  {busy || `Publish v${(current?.n || 0) + 1}`}
                </button>
              </>
            ) : compare ? (
              <>
                {secondary}
                {current && (
                  <button className={css.solid} type="button" onClick={() => openRevision(current)}>
                    Inspect current version
                  </button>
                )}
              </>
            ) : (
              <button className={css.solid} type="button" onClick={close}>
                Got it
              </button>
            )
          }
        >
          {restore ? (
            <div className={css.chrome}>
              <Thumbnail
                theme={restore.v.t}
                name={resolved(restore.v, storeName).name}
                image={resolved(restore.v, storeName).hero}
              />
              <p>
                This replaces your draft and unsaved edits. Your published design stays in place. You can undo the
                change and save again.
              </p>
            </div>
          ) : compare ? (
            <>
              <div className={css.twos}>
                {[current?.v, draft].map((item, i) => (
                  <div key={i}>
                    <h4>
                      {i ? 'Draft' : current ? `${release} · v${current.n}` : 'Original store'}{' '}
                      {item && themes[item.t].name}
                    </h4>
                    {item ? (
                      <div className={css.mini}>
                        <ThemeStore compact design={item} storeName={storeName} frames={frames} />
                      </div>
                    ) : (
                      <div className={css.legacy}>
                        <div>
                          <Layout size={27} aria-hidden />
                          <strong>{storeName}</strong>
                          <small>{active ? 'Live' : 'Private store'} · {frames.length} {frames.length === 1 ? 'frame' : 'frames'}</small>
                        </div>
                        <p>Your store uses its original layout. Publish your first theme to replace it.</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className={css.differences}>
                {!current ? (
                  'First custom theme'
                ) : changed.length ? (
                  <>
                    {'Changed '}
                    {changed.map((k) => (
                      <span key={k}>{fields[k]}</span>
                    ))}
                  </>
                ) : draftIsCurrent ? (
                  'No changes yet. Try another theme.'
                ) : (
                  'Theme override settings changed.'
                )}
              </div>
              {review && (
                <p>
                  {state.syncPending ? (
                    'Refresh the storefront before publishing again.'
                  ) : (
                    <>
                      Only the design of <strong>{storeName}</strong> changes. Products, campaigns and prices stay the
                      same.{' '}
                      {active
                        ? 'Shoppers will see the new design once refreshed.'
                        : 'This store stays private until activated in Store.'}
                    </>
                  )}
                </p>
              )}
            </>
          ) : (
            <div className={css.chrome}>
              <p>
                Choose a theme and customize your brand and homepage. Edited fields stay with you across themes. Use
                default to follow the theme again.
              </p>
              <p>
                Save your private draft before leaving. Compare it with your published version, then publish when
                ready. Use History to restore a design as a draft.
              </p>
            </div>
          )}
        </StudioDialog>
      )}
    </div>
  )
}
