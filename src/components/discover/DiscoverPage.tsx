import Link from '@/components/layout/PublicLink'
import { ArrowRight } from 'lucide-react'
import { ShopperImage } from '@/components/store/ShopperImage'
import type { DiscoverContent } from '@/modules/store/application/get-discover-content'

const linkStyle = 'group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[#dae1ed] bg-white motion-safe:transition-colors hover:border-[#154fe4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#154fe4]'
function columns(count: number) {
  if (count === 1) return 'grid-cols-1'
  return count === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'
}

const arrow = <ArrowRight className="h-5 w-5 shrink-0 rtl:rotate-180" aria-hidden="true" />

export function DiscoverPage({ content }: { content: DiscoverContent }) {
  const { copy, featured, merchants, demo, learningExample } = content
  const images = new Set<string>()

  return (
    <main className="consumer15 [overflow-wrap:anywhere]">
      <div className="mx-auto max-w-[1440px] px-[5.55%] py-8 sm:py-14">
        <section className="grid items-center gap-7 lg:grid-cols-2 lg:gap-12">
          <div>
            <p className="text-sm font-semibold text-[#154fe4]">VisuTry Discover</p>
            <h1 className="mt-3 text-balance text-[clamp(2rem,4vw,4rem)] font-semibold leading-[1.12] ltr:tracking-[-0.04em]">{copy.title}</h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 lg:text-lg">{copy.metaDescription}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {featured.length > 0 && <a href="#collections" className="rounded-full bg-[#154fe4] px-5 py-3 text-sm font-semibold text-white hover:bg-[#103bb0]">{copy.featuredTitle}</a>}
              <a href="#stores" className="rounded-full border border-current px-5 py-3 text-sm font-semibold hover:text-[#154fe4]">{merchants.length ? copy.merchantsTitle : demo.name}</a>
            </div>
          </div>
          <div className="relative aspect-[3/2] overflow-hidden rounded-3xl bg-slate-50">
            <ShopperImage src="/assets/consumer15/sun.webp" alt="" priority sizes="(max-width: 1024px) 90vw, 44vw" className="object-cover" />
          </div>
        </section>

        {learningExample && (
          <Link href={learningExample.href} className="mt-8 flex items-center justify-between gap-4 rounded-2xl bg-[#f0f5ff] p-6 hover:text-[#154fe4]">
            <div>
              <p className="text-sm font-semibold text-[#154fe4]">Frame comparison example</p>
              <h2 className="mt-1 text-xl font-semibold">{learningExample.headline}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{learningExample.description}</p>
            </div>
            {arrow}
          </Link>
        )}

        {featured.length > 0 && (
          <section id="collections" className="scroll-mt-24 pt-12 sm:pt-16">
            <h2 className="text-3xl font-semibold sm:text-4xl">{copy.featuredTitle}</h2>
            <div className={`mt-6 grid gap-5 ${columns(featured.length)}`}>
              {featured.map(item => {
                // Preserve every collection and its attribution. Reused pilot photos get a type-only card.
                const src = item.heroAssetUrl
                const duplicate = src && images.has(src)
                if (src) images.add(src)
                return (
                  <Link key={item.href} href={item.href} className={featured.length === 1 ? linkStyle + ' md:flex-row md:items-center' : linkStyle}>
                    <div className={`relative grid aspect-[16/10] place-items-center overflow-hidden bg-[#f1f5fc] ${featured.length === 1 ? 'md:w-1/2 lg:w-2/5' : ''}`}>
                      {duplicate
                        ? <span className="px-5 text-center text-2xl font-semibold text-[#154fe4]">{item.intentLabel}</span>
                        : <ShopperImage src={src} alt="" className={item.isProductImage ? 'object-contain p-5' : 'object-cover'} sizes={featured.length > 2 ? '(max-width: 768px) 90vw, (max-width: 1280px) 45vw, 30vw' : '(max-width: 768px) 90vw, 45vw'} />}
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                        <span>{item.merchantName}</span>
                        {item.referenceData && <span className="rounded-full bg-slate-100 px-3 py-1">{copy.referenceLabel}</span>}
                      </div>
                      <h3 className="mt-3 text-xl font-semibold">{item.headline}</h3>
                      <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{item.description}</p>
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
                        <span>{copy.frames} · {item.catalogCount}</span>
                        <span className="inline-flex items-center gap-2 font-semibold text-[#154fe4]">{copy.exploreEdit}{arrow}</span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        <section id="stores" className="scroll-mt-24 pt-12 sm:pt-16">
          {merchants.length > 0 && (
            <>
              <h2 className="text-3xl font-semibold sm:text-4xl">{copy.merchantsTitle}</h2>
              <div className={`mt-6 grid gap-4 ${columns(merchants.length)}`}>
                {merchants.map(merchant => (
                  <Link key={merchant.slug} href={merchant.href} className={linkStyle + ' justify-between gap-5 p-5' + (merchants.length === 1 ? ' md:flex-row md:items-center' : '')}>
                    <div className="flex items-center gap-3">
                      <div className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-xl font-semibold">
                        {merchant.logoUrl
                          ? <ShopperImage src={merchant.logoUrl} alt="" sizes="48px" className="object-contain p-1" />
                          : <span aria-hidden="true">{merchant.name.slice(0, 1)}</span>}
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold">{merchant.name}</h3>
                        {merchant.storeName && <p className="text-sm text-slate-600">{merchant.storeName}</p>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-slate-600">{merchant.referenceData ? copy.referenceLabel : copy.liveLabel}</span>
                      <span className="inline-flex items-center gap-2 font-semibold text-[#154fe4]">{copy.openStore}{arrow}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
          {(featured.some(item => item.referenceData) || merchants.some(item => item.referenceData)) && (
            <p className="mt-5 text-sm leading-relaxed text-slate-600">{copy.referenceDisclosure}</p>
          )}
          <Link href={demo.href} className="mt-7 flex items-center justify-between gap-4 rounded-3xl bg-[#091e3e] p-6 text-white hover:bg-[#113674] sm:p-8">
            <div>
              <h3 className="text-xl font-semibold">{demo.name}</h3>
              <p className="mt-2 text-sm leading-6 text-blue-100">{demo.description}</p>
            </div>
            {arrow}
          </Link>
        </section>
      </div>
    </main>
  )
}
