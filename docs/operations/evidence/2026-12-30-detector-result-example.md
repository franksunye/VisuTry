# Consumer 1.5 · English guide images and detector example

## What was measured

The two VSEO-003 captures show the current free detector on the same synthetic portrait as Advisor. The original asset is `public/assets/consumer15/self.webp` (SHA-256 `843d827bcf7566e40c1bb895d7cf48a1b61fcb69e740fa8a009e1c66b79c6536`). This is illustrative editorial evidence. No visitor's image or personal result was used.

- Base 25ee1c40. Local Next.js 14.2.35 route harness with the actual Detector page, UI, styles, image compression and landmark pipeline. Analytics was mocked and off-origin traffic was blocked.
- Chromium 143.0.7499.0 with SwiftShader, MediaPipe Tasks Vision 0.10.35. Local model SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`.
- Upload the sample through the hydrated input on the English detector. Both runs yielded round, runner-up oval. The geometry match was 0.69 and photo quality 90. Neither is an accuracy estimate.
- Length / width 1.203, jaw / cheek 0.881, forehead / cheek 0.743. The four displayed values are Balanced, Wide, Moderate and Defined. These constants never replace a visitor's own result.
- Capture the result hero at viewport 1130 × 1050, DPR 1.25, and its photo and summary above the actions at 390 × 1050, DPR 2. Both PNG masters in `assets/visual-seo/B01/source` are unretouched browser captures. The picture element uses the portrait variant on narrow screens. No runtime inference for either image.

## Other illustrations

Run `node scripts/render-consumer-guides.cjs` from the repo root with Chromium installed in Playwright. The script is the editable master for the other updated figures. It composes the approved samples and fonts, encodes both captured PNGs, and builds the language-neutral share card. It is not a build step. Use a new public URL on future refreshes to avoid stale caches.

The diagrams are teaching aids. The oval guide uses the separate synthetic shopper from the [November capture](2026-11-21-detector-result-example.md) and three preset references. The two multi-shape charts are unchanged. No third-party campaign or shopper media was used. The portfolio is not evidence of optical fit, personalized recommendations or paid conversion.
