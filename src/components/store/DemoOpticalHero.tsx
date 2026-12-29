import Image from 'next/image'
import { publicMerchantImageUrl, shouldBypassMerchantImageOptimization } from '@/lib/is-loopback-image-url'
import type { PublicExperienceDiscovery, PublicDiscoveryFrame } from '@/modules/store/application/get-public-experience-discovery'

export function canShowDemoOpticalHero({ merchant, experience }: PublicExperienceDiscovery, locale: string) {
  return locale === 'en' && experience.type === 'STORE' && experience.status === 'ACTIVE'
    && merchant.slug === 'visutry-demo-optical' && merchant.isCanonicalVisuTryDemo === true
    && merchant.generativeTryOnAvailable === true
}

type HeroFrame = Pick<PublicDiscoveryFrame, 'imageUrl' | 'name'>

export function DemoOpticalHero({ frames }: { frames: HeroFrame[] }) {
  const available = frames.filter(frame => publicMerchantImageUrl(frame.imageUrl))
  const pair = ['VT Rowan', 'VT Lane'].map(name => available.find(frame => frame.name === name))
  const stillLife = pair.every(Boolean) ? pair : available.slice(0, 2)

  return (
    <section data-testid="demo-optical-hero" aria-labelledby="demo-optical-heading"
      className="grid items-center gap-7 py-7 text-[#162e2b] sm:py-10 lg:grid-cols-[.85fr_1.15fr] lg:gap-12 lg:py-12">
      <div>
        <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[.18em] text-[#49675e]">
          <span className="h-px w-7 bg-[#748f85]" aria-hidden="true" />
          AI Eyewear Stylist
        </p>
        <h1 id="demo-optical-heading" className="mt-4 text-[clamp(2.7rem,5.4vw,5rem)] font-normal leading-[1.02] tracking-[-.045em] sm:mt-6"
          style={{ fontFamily: 'Georgia, serif' }}>
          Soft curves or <em className="block">sharp lines?</em>
        </h1>
        <p className="mt-4 max-w-sm text-[15px] leading-6 text-[#405853] sm:mt-6 sm:text-base sm:leading-7">
          Tell us where you’ll wear your glasses and how you want to look. We’ll explain which pair to try first.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 sm:mt-8 sm:gap-x-6">
          <a href="/en/store/visutry-demo-optical?stylist=1" data-demo-stylist="true"
            className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#153f38] px-4 sm:gap-5 sm:px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#23584f] focus-visible:outline-offset-4">
            Find my frames <span aria-hidden="true" className="text-xl leading-none">→</span>
          </a>
          <a href="#featured-frames" className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-[#8b9d96] underline-offset-[6px] hover:decoration-current">
            Browse all
          </a>
        </div>
        <p className="mt-3 max-w-sm text-xs leading-5 text-[#536863]">
          Samples only, not for sale. Prepared images use a model.
        </p>
      </div>
      {stillLife.length > 0 && (
        <div className="relative isolate aspect-[1.6] overflow-hidden rounded-[1.25rem] bg-[linear-gradient(130deg,#dfe3d9_0%,#f1efe8_48%,#e4ded1_100%)] sm:aspect-[1.8] lg:aspect-[1.34]">
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(120deg,transparent_20%,#ffffff55_36%,transparent_58%)]" />
          {stillLife.map((frame, index) => {
            if (!frame?.imageUrl) return null
            return (
              <figure key={index} className="absolute inset-0">
                <div className={`absolute h-[56%] w-[68%] mix-blend-multiply ${stillLife.length === 1
                  ? 'left-[16%] top-[22%] -rotate-6'
                  : index === 0 ? 'left-[2%] top-0 -rotate-6' : 'bottom-0 right-[2%] -rotate-6'}`}>
                  <Image src={frame.imageUrl} alt="" fill priority sizes="(min-width: 1024px) 40vw, 68vw"
                    className="object-contain" unoptimized={shouldBypassMerchantImageOptimization(frame.imageUrl)} />
                </div>
                <figcaption className={`absolute text-[10px] font-medium uppercase tracking-[.13em] text-[#425851] sm:text-xs ${index === 0 ? 'right-[6%] top-[24%]' : 'bottom-[24%] left-[6%]'}`}>
                  {frame.name}
                </figcaption>
              </figure>
            )
          })}
        </div>
      )}
    </section>
  )
}
