'use client'

import { NearbyImage } from '@/components/seo/NearbyImage'
import Image from '@/components/seo/PublicMediaImage'
import { useState } from 'react'
import { useSampleReady } from '@/components/consumer/useSampleReady'
import { FACE_ANALYSIS_CREDIT_COST } from '@/config/face-analysis'
import ui from './FaceStudio.module.css'
import styles from './AdvisorGuest.module.css'

const views = ['Free check', 'Preview', 'Full report'] as const
type View = (typeof views)[number]

// Consumer 1.5 sample portrait and precomputed outline. No detector, upload or
// personalized report runs here. The real gate owns all task and billing state.
// The demo measured round (0.69), runner-up oval and 90% photo quality.
const contour = 'M502,192L564,191 620,197 668,212 703,240 728,278 744,323 754,379 757,432 756,487 749,546 735,608 714,656 687,691 654,723 626,745 598,763 564,777 522,781 480,780 446,769 416,754 388,735 353,706 326,673 302,626 285,565 273,506 267,451 265,398 272,342 285,295 307,254 340,224 385,206 440,196 502,192'
const outline = 'M410,609L423,622 439,635 462,649 490,658 521,660 552,656 579,646 601,631 615,617 626,604M410,609L421,606 436,601 457,595 487,589 519,594 550,587 580,591 601,596 616,601 626,604M419,611L436,615 450,617 470,619 493,620 520,622 546,620 569,616 588,613 602,610 619,606M419,611L435,614 450,617 470,618 493,620 519,621 546,619 569,615 588,612 602,610 619,606M670,370L663,376 654,380 643,383 625,385 606,384 587,383 574,384 568,383M670,370L666,366 659,361 647,355 628,352 609,354 589,363 575,375 568,383M705,319L684,304 655,299 613,305 554,329M714,308L693,289 660,281 615,286 561,298M350,381L358,386 366,390 378,392 395,393 414,390 432,388 445,387 451,386M350,381L353,376 359,370 370,364 388,360 407,361 427,368 444,379 451,386M311,334L328,317 357,309 399,313 458,332M300,323L319,303 349,292 394,294 449,302' + contour
const points = [[502,192], [522,781], [267,451], [757,432], [293,493], [735,476], [326,673], [714,656], [508,376], [350,381], [670,370]]

const picks = [
  ['Rectangle', 'A straight brow adds definition. Look for softly rounded corners if a sharp edge feels too strong.'],
  ['Round', 'A slim rim echoes the curve of the jaw. Try a slightly wider pair to leave space at the temples.'],
  ['Browline', 'A darker top edge draws attention to the eyes while the fine lower rim keeps the cheeks visible.'],
  ['Cat-eye', 'Lifted corners lead the eye outward. Check that the lower edge stays clear of your cheeks when you smile.'],
]

// These highlights refer to the same precomputed points as the portrait overlay.
const details = [
  ['Face shape', 'Round', contour],
  ['Face length', 'Balanced', 'M502 192L522 781'],
  ['Face width', 'Wide', 'M267 451L757 432'],
  ['Jawline', 'Moderate', 'M326 673L353 706 385 726 416 754 448 769 480 780 522 781 564 777 598 763 635 745 666 712 688 692 714 656'],
  ['Cheekbone span', 'Defined', 'M293 493L735 476'],
  ['Photo alignment', 'Well aligned', 'M350 381L670 370 M508 300L516 545'],
]

export function AdvisorSample() {
  const ready = useSampleReady()
  const [view, setView] = useState<View>('Preview')
  const free = view === 'Free check'
  const full = view === 'Full report'

  return (
    <section id="sample-report" className={styles.sample} aria-label="Sample report">
      <div className={styles.head}>
        <h2>Inside the report</h2>
        <div className={styles.toggle} role="group" aria-label="Choose a sample">
          {views.map(option => (
            <button key={option} type="button" disabled={!ready} aria-pressed={view === option}
              aria-controls="sample-result" onClick={() => setView(option)}>
              {option}
            </button>
          ))}
        </div>
      </div>
      <div className={`${ui.hero} ${full ? ui.full : ''}`}>
        <div className={ui.portrait}>
          <Image src="/assets/consumer15/self.webp" fill staticOnly sizes="(max-width: 760px) 90vw, 480px"
            alt="Front-facing sample portrait before trying on frames" />
          {!full && (
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice"
              className={styles.mesh} fill="none" aria-hidden>
              <path d={outline} stroke="white" strokeWidth="2" opacity=".75" />
              {points.map(([x, y]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="white" stroke="#154fe4" strokeWidth="2" />
              ))}
            </svg>
          )}
          <span className={ui.tag}>Sample portrait</span>
        </div>
        <div id="sample-result" className={ui.summary} aria-live="polite" aria-atomic="true">
          <p className={ui.eyebrow}>Sample · {free ? 'Face Shape Detector' : 'Glasses Advisor'}</p>
          <h3 className={ui.heading}>
            {free ? <>Likely <em>round.</em></> : full ? <>Full <em>report.</em></> : <>Frame <em>preview.</em></>}
          </h3>
          <div className={ui.pills}>
            <span>{free ? 'Close geometry match' : 'Round · 69% confidence'}</span>
            <span>90% photo quality</span>
          </div>
          <p className={ui.body}>
            {free ? 'The cheeks are the widest point, with a softly curved jaw. Oval is the closest alternative.'
              : full ? 'A straight upper rim adds definition above the cheeks. Try a shallower lens to keep the lower rim clear when smiling.'
              : 'Start with rectangle or round frames. The full report explains why each shape made the shortlist.'}
          </p>
          {full && (
            <dl className={ui.facts}>
              <div><dt>Face length</dt><dd>Balanced</dd></div>
              <div><dt>Face width</dt><dd>Wide</dd></div>
              <div><dt>Jawline</dt><dd>Moderate</dd></div>
              <div><dt>Cheekbones</dt><dd>Defined</dd></div>
            </dl>
          )}
          {!free && (
            <div className={full ? ui.strip : ui.teasers}>
              {picks.slice(0, full ? 4 : 2).map(([name]) => (
                <figure key={name}>
                  <NearbyImage ratio="3 / 2">
                    <Image src={`/assets/glasses-presets/${name.toLowerCase()}-classic.jpg`}
                      width={300} height={200} sizes="(max-width: 760px) 40vw, 240px" alt="" />
                  </NearbyImage>
                  <figcaption className={full ? 'sr-only' : undefined}>{name}</figcaption>
                </figure>
              ))}
            </div>
          )}
          <p className={ui.note}>
            {free ? 'Free on your device. See six illustrated details without signing in or uploading your photo.'
              : full ? 'Paid unlock · Includes ranked picks, styles to avoid and personal shopping tips. Try-ons use separate credits.'
              : `Personal analysis uses ${FACE_ANALYSIS_CREDIT_COST} credit. If you see a preview, you can choose whether to unlock the full report.`}
          </p>
        </div>
      </div>
      {free && (
        <ul className={styles.details} aria-label="Six illustrated details">
          {details.map(([label, value, highlight]) => (
            <li key={label}>
              <svg viewBox="190 126 644 728" fill="none" strokeLinecap="round" aria-hidden>
                <path d={outline} stroke="#8b9eba" strokeWidth="8" />
                <path d={highlight} stroke="#154fe4" strokeWidth="18" />
              </svg>
              {label}<strong>{value}</strong>
            </li>
          ))}
        </ul>
      )}
      {full && (
        <div className={styles.reasons}>
          {picks.map(([name, reason], i) => (
            <div key={name}><h4><span>0{i + 1}</span> {name}</h4><p>{reason}</p></div>
          ))}
        </div>
      )}
    </section>
  )
}
