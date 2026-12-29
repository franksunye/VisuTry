"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowLeft, ArrowRight, ArrowUpRight, Camera, ChevronRight, Download, HelpCircle, Image as ImageIcon, Info, X } from "lucide-react"
import { TryOnResultImage } from "@/components/OptimizedImage"
import { TOP_PICK_GLASSES_PRESETS } from "@/config/glasses-presets"
import { getTryOnConfig, type TryOnType } from "@/config/try-on-types"
import { downloadTryOn } from "./ResultDisplay"
import { TryOnStartLink } from "./TryOnStartLink"
import s from "./Studio.module.css"

const comparePath = "/en/try-on/glasses/compare"
const sampleBefore = "/assets/consumer15/self.webp"
const sampleAfter = "/assets/consumer15/amber.webp"

export function StudioBar({ back = "/en", help, resultId }: {
  back?: string
  help?: string
  resultId?: string
}) {
  const bar = useRef<HTMLDivElement>(null)
  // The catalog and style form can extend several screens below the result.
  // Reveal it once per submission, without disturbing later polling updates.
  useEffect(() => {
    if (resultId && bar.current && bar.current.getBoundingClientRect().top < 0) {
      bar.current.scrollIntoView?.({ block: "start" })
    }
  }, [resultId])

  const tip = useRef<HTMLDialogElement>(null)
  return (
    <div className={s.bar} ref={bar}>
      <Link href={back}><ArrowLeft size={17} /><span>Back</span></Link>
      <button type="button" onClick={() => tip.current?.showModal()}><HelpCircle size={17} /><span>Help</span></button>
      <dialog ref={tip} className={s.tip} aria-label="Try-on tips">
        <h2 className={s.subtitle}>Try-on tips</h2>
        <p>{help || "Face the camera in even light without glasses. Choose a clear, straight-on image of the frame. Each successful preview uses one credit. Check size and fit with the seller."}</p>
        <button type="button" className={s.button} onClick={() => tip.current?.close()}>Got it</button>
      </dialog>
    </div>
  )
}

export function StudioPortrait({ photo, result, change, remove, children, original: controlled, onToggle }: {
  photo?: string
  result?: { imageUrl: string; taskId: string }
  original?: boolean
  onToggle?: () => void
  change?: () => void
  remove?: () => void
  children?: React.ReactNode
}) {
  const [sampleOriginal, setSampleOriginal] = useState(false)
  const original = controlled ?? (!photo && sampleOriginal)
  const before = photo || sampleBefore
  const toggle = onToggle || (() => setSampleOriginal(!sampleOriginal))
  const showSwitch = result ? Boolean(photo) : !photo && !children
  return (
    <figure className={s.portrait} data-testid={result ? "try-on-result-image-viewport" : undefined}>
      {children || (result && !original ? (
        <TryOnResultImage src={result.imageUrl} alt="AI Try-On Result" priority useFill className="object-contain" />
      ) : (
        <img src={original ? before : photo || sampleAfter} className={photo ? s.full : undefined}
          alt={photo ? "Your photo" : original ? "Sample portrait" : "Sample glasses preview"} />
      ))}
      {!children && (change && photo ? (
        <button type="button" onClick={change} className={s.badge}>Your photo · Change</button>
      ) : (
        <figcaption className={s.badge}>{original ? "Original" : result ? "AI preview" : photo ? "Your photo" : "Sample preview"}</figcaption>
      ))}
      {remove && photo && !children && (
        <button type="button" onClick={remove} className={s.remove} aria-label="Remove your photo"><X size={20} /></button>
      )}
      {showSwitch && (
        <button type="button" className={s.inset} onClick={toggle} aria-label={original ? "Show preview" : "Show original"}>
          <img alt="" src={original ? result?.imageUrl || sampleAfter : before} />
        </button>
      )}
    </figure>
  )
}

export function StudioResult({ photo, result, tryAgain, glasses, advisor }: {
  photo?: string
  result: { imageUrl: string; taskId: string }
  tryAgain: () => void
  glasses: boolean
  advisor: React.ReactNode
}) {
  const [original, setOriginal] = useState(false)
  const preset = TOP_PICK_GLASSES_PRESETS.find((p) => p.name === "Round")
  return (
    <section className={s.stage}>
      <div className={s.copy}>
        <p className={s.kicker}>Your virtual try-on</p>
        <h1 className={s.title}>Here’s your look.</h1>
        <p className={s.lead}>{glasses ? "Look at the top corners and the line across your brow. Do you like how the frame follows your features?" : "Check the proportions and color against your original photo."}</p>
        <div className={s.actions}>
          <button type="button" className={s.button} onClick={() => downloadTryOn(result.imageUrl, result.taskId)}>
            Download look <Download size={19} />
          </button>
          {photo && <button type="button" className={s.link} onClick={() => setOriginal(!original)}>
            {original ? "View preview" : "View original"}
          </button>}
        </div>
        {glasses && (
          <Link href={comparePath} className={s.row}>
            {preset && <img src={`/${preset.assetPath}`} alt="" />}
            <span>Compare more frames<small>New preview · 1 credit per frame</small></span><ChevronRight size={18} />
          </Link>
        )}
        <div>
          <button className={s.link} type="button" onClick={tryAgain}>Try Again <ArrowRight size={17} /></button>
          {advisor}
        </div>
        <p className={s.note}><Info size={16} />Confirm sizing with your seller.</p>
      </div>
      <StudioPortrait photo={photo} result={result} original={original} onToggle={() => setOriginal(!original)} />
    </section>
  )
}

export function StudioAdvisor({ onDismiss, onClick, href }: {
  onDismiss?: () => void
  onClick: () => void
  href: string
}) {
  return (
    <aside aria-label="Glasses Advisor recommendation" className={s.advice}>
      <Link className={s.link} href={href} onClick={onClick}>Open Glasses Advisor <ArrowUpRight size={16} /></Link>
      {onDismiss && <button type="button" onClick={onDismiss} aria-label="Dismiss Glasses Advisor recommendation"><X size={17} /></button>}
    </aside>
  )
}

export const photoTips = {
  GLASSES: "Use a selfie and a front view of the glasses. A store screenshot works too.",
  OUTFIT: "Use a clear photo of yourself and a separate image of the outfit you want to try.",
  SHOES: "Use a photo with your feet in full view and a separate photo of the shoes.",
  ACCESSORIES: "Show where you want to wear the accessory and add a separate photo of the item.",
} satisfies Record<TryOnType, string>

export function StudioIntro({ type, tryOnType }: { type: string; tryOnType: TryOnType }) {
  const params = useSearchParams()
  const config = getTryOnConfig(tryOnType)
  const glasses = tryOnType === "GLASSES"
  const direct = glasses && params.get("source") === "free-face-shape-detector"
  return (
    <div className={s.workspace}>
      <StudioBar help={glasses ? undefined : photoTips[tryOnType]} />
      <section className={s.stage}>
        <div className={s.copy}>
          <p className={s.kicker}>{direct ? "From your free check" : "Virtual try-on"}</p>
          <h2 className={s.title}>{glasses ? direct ? "Try your own pair." : "Bring your own frame." : config.displayName}</h2>
          <p className={s.lead}>{photoTips[tryOnType]}</p>
          <div className={s.rows}>
            <div className={s.row}>
              <Camera />
              <span>Your photo<small>{direct && params.has("photoHandoff") ? "Sign in to continue with your photo if it’s still on this device." : glasses ? "Face the camera without glasses." : "Use good lighting."}</small></span>
            </div>
            <div className={s.row}>
              <ImageIcon />
              <span>{config.name} image<small>{glasses ? "Upload a frame or explore presets." : config.itemImagePlaceholder}</small></span>
            </div>
          </div>
          <div className={s.actions}>
            <TryOnStartLink locale="en" type={type} label="Sign in to try on" className={s.button} prefetch={false} />
            {glasses && <Link className={s.link} href={comparePath}>{direct ? "Compare presets" : "View styles"}</Link>}
          </div>
          <p className={s.note}><Info size={16} />Each successful preview uses 1 credit.</p>
        </div>
        <StudioPortrait>{!glasses && <div className="text-center"><ImageIcon className="mx-auto mb-3" size={44} />{config.name} preview</div>}</StudioPortrait>
      </section>
    </div>
  )
}
