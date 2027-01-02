import type { Design } from '@/modules/merchant/domain/store-design'
import { PublishedStore } from '@/components/design/PublishedStore'
import { canShowDemoOpticalHero, DemoOpticalHero } from './DemoOpticalHero'
import { imageForPublishedSlot } from '@/modules/store/application/public-image-contract'
import { publicCampaignEdgePath, publicStoreEdgePath } from '@/modules/store/application/public-edge-contract'
import { ShopperImage } from './ShopperImage'
import type { Locale } from '@/i18n'
import { ExternalLink, Store } from 'lucide-react'
import type { PublicExperienceDiscovery } from '@/modules/store/application/get-public-experience-discovery'
import { resolvePresentationMode } from '@/modules/store/domain/presentation-mode'
import type { PresentationMode } from '@/modules/store/domain/presentation-mode'
import {
  buildExperienceDiscoveryJsonLd,
  serializeJsonLd,
} from '@/lib/store-discovery-seo'
import { buildStoreOutboundUrl, type StoreOutboundLinkType } from '@/lib/store-outbound-links'
import { MerchantShopperAccountControlSlot } from '@/components/store/MerchantShopperAccountControlSlot'
import { MerchantHandoffLink } from '@/components/store/MerchantHandoffLink'
import { publicMerchantImageUrl } from '@/lib/is-loopback-image-url'
import { brandAccentForDisplay } from '@/modules/merchant/domain/merchant-brand-kit'
import { getMerchantDiscoveryEditorial, normalizeMerchantDiscoveryDestinations } from '@/modules/store/application/merchant-discovery-editorial'
import { ExperienceDiscoveryEditorial } from '@/components/store/ExperienceDiscoveryEditorial'

type CollectionLabels = {
  explore: string
  selected: string
  shape: string
  material: string
  color: string
  width: string
  product: string
  visit: string
  title: string
}

const collectionLabels: Record<Locale, CollectionLabels> = {
  en: {
    explore: 'Explore the collection', selected: 'Selected frames',
    shape: 'Shape', material: 'Material', color: 'Color', width: 'Width',
    product: 'View product', visit: 'Visit {name}', title: 'Shop the {name} eyewear collection',
  },
  ja: {
    explore: 'コレクションを見る', selected: '厳選フレーム',
    shape: '形', material: '素材', color: '色', width: '幅',
    product: '商品を見る', visit: '{name}を見る', title: '{name}のアイウェア',
  },
  ar: {
    explore: 'استكشف المجموعة', selected: 'إطارات مختارة',
    shape: 'الشكل', material: 'المادة', color: 'اللون', width: 'العرض',
    product: 'عرض المنتج', visit: 'زيارة {name}', title: 'مجموعة نظارات {name}',
  },
  de: {
    explore: 'Kollektion ansehen', selected: 'Ausgewählte Fassungen',
    shape: 'Form', material: 'Material', color: 'Farbe', width: 'Breite',
    product: 'Produkt ansehen', visit: '{name} besuchen', title: 'Brillen von {name}',
  },
  ru: {
    explore: 'Посмотреть коллекцию', selected: 'Избранные оправы',
    shape: 'Форма', material: 'Материал', color: 'Цвет', width: 'Ширина',
    product: 'Смотреть товар', visit: 'Перейти в {name}', title: 'Очки от {name}',
  },
  id: {
    explore: 'Lihat koleksi', selected: 'Bingkai pilihan',
    shape: 'Bentuk', material: 'Bahan', color: 'Warna', width: 'Lebar',
    product: 'Lihat produk', visit: 'Kunjungi {name}', title: 'Koleksi kacamata {name}',
  },
  es: {
    explore: 'Ver colección', selected: 'Monturas seleccionadas',
    shape: 'Forma', material: 'Material', color: 'Color', width: 'Ancho',
    product: 'Ver producto', visit: 'Visitar {name}', title: 'Colección de gafas de {name}',
  },
  pt: {
    explore: 'Ver coleção', selected: 'Armações selecionadas',
    shape: 'Formato', material: 'Material', color: 'Cor', width: 'Largura',
    product: 'Ver produto', visit: 'Visitar {name}', title: 'Coleção de óculos de {name}',
  },
  fr: {
    explore: 'Voir la collection', selected: 'Montures sélectionnées',
    shape: 'Forme', material: 'Matière', color: 'Couleur', width: 'Largeur',
    product: 'Voir le produit', visit: 'Visiter {name}', title: 'Lunettes de {name}',
  },
}

function formatPrice(price: number | null, currency: string | null): string | null {
  if (price === null || price === undefined) return null
  const code = (currency || 'usd').toUpperCase()
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(price / 100)
  } catch {
    return `${(price / 100).toFixed(2)} ${code}`
  }
}

function factLabel(value: string | null): string | null {
  return value?.trim() || null
}

function externalLinkProps(
  url: string,
  experienceType: 'STORE' | 'CAMPAIGN',
  experienceSlug: string,
  linkType: StoreOutboundLinkType,
) {
  return {
    href: buildStoreOutboundUrl(url, { experienceType, experienceSlug, linkType }),
    target: '_blank' as const,
    rel: 'noopener noreferrer',
  }
}

function ExperienceHeroVisual({ title, heroImage, publicImagePage, isProduct, mode }: {
  publicImagePage?: string
  title: string
  heroImage?: string | null
  isProduct: boolean
  mode: PresentationMode
}) {
  return (
    <figure className="overflow-hidden rounded-3xl bg-slate-50">
      <div className={`relative ${mode === 'EDITORIAL_FIRST' ? 'aspect-[16/9]' : 'aspect-[16/10]'}`}>
        <ShopperImage src={heroImage} publicImagePage={publicImagePage} alt={title} priority sizes="(max-width: 1024px) 100vw, 55vw"
          className={isProduct ? 'object-contain p-5' : 'object-cover'} />
      </div>
      <figcaption className="px-5 py-3 text-sm font-medium text-slate-700">{title}</figcaption>
    </figure>
  )
}

export function ExperienceDiscoveryContent({
  discovery,
  locale,
  pathname,
  archivedCampaignCopy,
  design,
}: {
  discovery: PublicExperienceDiscovery
  locale: Locale
  pathname: string
  design?: Design | null
  archivedCampaignCopy?: { title: string; body: string; storeLink: string }
}) {
  const copy = collectionLabels[locale]
  const isCampaign = discovery.experience.type === 'CAMPAIGN'
  const isArchivedCampaign = isCampaign && discovery.experience.status === 'ARCHIVED'
  const normalizedDiscovery = normalizeMerchantDiscoveryDestinations(discovery)
  const safeDiscovery = {
    ...normalizedDiscovery,
    merchant: {
      ...normalizedDiscovery.merchant,
      logoUrl: publicMerchantImageUrl(normalizedDiscovery.merchant.logoUrl),
      ...(isArchivedCampaign ? { websiteUrl: null } : {}),
    },
    experience: { ...normalizedDiscovery.experience, heroAssetUrl: publicMerchantImageUrl(normalizedDiscovery.experience.heroAssetUrl) },
    frames: normalizedDiscovery.frames.map((frame) => ({
      ...frame,
      imageUrl: publicMerchantImageUrl(frame.imageUrl),
      ...(isArchivedCampaign ? { productUrl: null } : {}),
    })),
  }
  const { merchant, experience, frames } = safeDiscovery
  const page = isCampaign ? publicCampaignEdgePath(merchant.slug, experience.slug) : publicStoreEdgePath(merchant.slug)
  const published = page === pathname && experience.status === 'ACTIVE' &&
    experience.merchantId === merchant.id && (discovery.visibility === 'PUBLIC_INDEX' || discovery.visibility === 'PUBLIC_NOINDEX')
  function imagePage(src: string | null | undefined, slot: 'product' | 'hero' | 'logo') {
    return published && imageForPublishedSlot(src, slot, merchant.id, experience.id) ? pathname : undefined
  }
  const demo = canShowDemoOpticalHero(safeDiscovery, locale)
  const editorial = locale === 'en' ? getMerchantDiscoveryEditorial(safeDiscovery) : null
  const brandAccent = brandAccentForDisplay(merchant.accentColor)
  const title = editorial?.headline || experience.headline?.trim() || (experience.type === 'STORE'
    ? copy.title.replace('{name}', () => merchant.name)
    : experience.name)
  const description = editorial?.description || experience.description?.trim()
  const heroImage = experience.heroAssetUrl || frames.find((frame) => frame.imageUrl)?.imageUrl
  const presentationMode = resolvePresentationMode({
    experienceType: experience.type,
    persistedPresentationMode: experience.presentationMode,
  })
  const jsonLd = buildExperienceDiscoveryJsonLd({ discovery: safeDiscovery, pathname, locale })

  if (demo) {
    return (
      <main lang={locale} data-store-discovery="true" data-presentation-mode={presentationMode}
        className="relative min-h-screen bg-white">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
        <DemoOpticalHero frames={frames} account={
          <MerchantShopperAccountControlSlot merchantSlug={merchant.slug} experienceType={experience.type} experienceSlug={undefined} locale={locale} />
        } />
        {merchant.websiteUrl && (
          <a {...externalLinkProps(merchant.websiteUrl, experience.type, experience.slug, 'merchant')}
            className="mx-[4%] inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-700 hover:underline">
            {copy.visit.replace('{name}', () => merchant.name)} <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </main>
    )
  }

  if (design && !isCampaign && experience.status === 'ACTIVE') {
    return (
      <main lang={locale} data-store-discovery="true" data-presentation-mode={presentationMode} className="mx-auto max-w-[1680px] bg-white">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
        <PublishedStore design={design} storeName={merchant.name} canTry={merchant.generativeTryOnAvailable}
          frames={frames.map(frame=>({
            id: frame.id, name: frame.name, shape: frame.shape, imageUrl: frame.imageUrl || '',
            price: formatPrice(frame.price,frame.currency),
            details: [frame.brand,frame.shape,frame.material,frame.color,frame.widthClass].filter(Boolean).join(' · '),
            href: frame.productUrl ? externalLinkProps(frame.productUrl,'STORE',experience.slug,'product').href : undefined,
          }))}/>
        <div className="mx-[4%] flex flex-wrap items-center gap-4 py-6 text-sm">
          {[experience.primaryHandoff,experience.secondaryHandoff].map((handoff,i)=>handoff ? (
            <MerchantHandoffLink key={i} handoff={handoff} merchantSlug={merchant.slug} experienceSlug={experience.slug}
              experienceType="STORE" surface="DISCOVERY" locale={locale} className="inline-flex min-h-11 items-center rounded-full border px-5 font-semibold"/>
          ) : null)}
          {merchant.websiteUrl && <a {...externalLinkProps(merchant.websiteUrl,'STORE',experience.slug,'merchant')} className="font-semibold underline">{copy.visit.replace('{name}', () => merchant.name)}</a>}
          <MerchantShopperAccountControlSlot merchantSlug={merchant.slug} experienceType="STORE" experienceSlug={undefined} locale={locale} />
        </div>
        {editorial && <ExperienceDiscoveryEditorial editorial={editorial}/>}
      </main>
    )
  }

  return (
    <main
      lang={locale}
      data-store-discovery="true"
      data-archived-campaign={isArchivedCampaign ? 'true' : undefined}
      data-presentation-mode={presentationMode}
      className="relative min-h-screen [overflow-wrap:anywhere] bg-[#f7f8fb] text-slate-950"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-[540px] bg-[radial-gradient(circle_at_78%_18%,rgba(191,219,254,0.42),transparent_33%),radial-gradient(circle_at_16%_8%,rgba(254,243,199,0.42),transparent_30%)]" />
      <div className="relative mx-auto max-w-[1440px] px-5 pb-10 pt-5 sm:px-8 lg:px-10">
        <header className="relative z-40 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/80 bg-white/75 px-5 py-4 shadow-[0_18px_60px_rgba(15,23,42,0.06)] backdrop-blur-xl sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
              {merchant.logoUrl ? (
                <ShopperImage src={merchant.logoUrl} publicImagePage={imagePage(merchant.logoUrl, 'logo')} alt="" sizes="48px" className="object-contain p-1.5" />
              ) : (
                <Store className="h-6 w-6" style={{ color: brandAccent }} aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="font-serif text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">{merchant.name}</p>
            </div>
          </div>
          {!isArchivedCampaign ? (
            <MerchantShopperAccountControlSlot
              merchantSlug={merchant.slug}
              experienceType={experience.type}
              experienceSlug={isCampaign ? experience.slug : undefined}
              locale={locale}
            />
          ) : null}
        </header>

        <section className={`mt-8 rounded-[2.25rem] border border-white bg-white/90 p-5 shadow-[0_35px_100px_rgba(30,64,175,0.12)] sm:p-8 ${isCampaign ? 'lg:p-10' : ''}`}>
          <div className={`grid items-center gap-8 ${isCampaign ? 'lg:grid-cols-[0.88fr_1.12fr]' : 'lg:grid-cols-[0.78fr_1.22fr]'}`}>
            <div>
              <h1 className="mt-5 font-serif text-4xl font-semibold leading-[1.08] tracking-[-0.035em] text-slate-950 sm:text-5xl lg:text-6xl">{title}</h1>
              {description ? <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">{description}</p> : null}
              {isArchivedCampaign && archivedCampaignCopy ? (
                <div role="status" aria-live="polite" className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
                  <p className="font-semibold text-slate-900">{archivedCampaignCopy.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{archivedCampaignCopy.body}</p>
                </div>
              ) : null}
              {!isArchivedCampaign ? <a href="#featured-frames" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-2xl px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-90"
                style={{ backgroundColor: brandAccent }}>
                {copy.explore}
              </a> : null}
              {!isArchivedCampaign && (experience.primaryHandoff || experience.secondaryHandoff) ? (
                <div className="mt-3 flex flex-wrap gap-3">
                  {[experience.primaryHandoff, experience.secondaryHandoff].filter((handoff) => handoff !== null).map((handoff, index) => handoff ? (
                    <MerchantHandoffLink
                      key={`${handoff.action}-${index}`}
                      handoff={handoff}
                      merchantSlug={merchant.slug}
                      experienceSlug={experience.slug}
                      experienceType={experience.type}
                      surface="DISCOVERY"
                      locale={locale}
                      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white/90 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-slate-500"
                    />
                  ) : null)}
                </div>
              ) : null}
            </div>
            <div>
              <ExperienceHeroVisual
                title={editorial?.headline || (isCampaign ? experience.name : title)}
                isProduct={!experience.heroAssetUrl}
                heroImage={heroImage}
                publicImagePage={imagePage(heroImage, experience.heroAssetUrl ? 'hero' : 'product')}
                mode={presentationMode}
              />
            </div>
          </div>
          <section className="mt-8 border-t border-slate-200/80 pt-7" aria-labelledby="featured-frames">
            <div className="mb-4">
              <h2 id="featured-frames" className="font-serif text-2xl font-semibold text-slate-950 sm:text-3xl">{isCampaign ? copy.selected : copy.explore}</h2>
            </div>

            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {frames.map((frame) => {
                const price = formatPrice(frame.price, frame.currency)
                const facts = [
                  [copy.shape, factLabel(frame.shape)],
                  [copy.material, factLabel(frame.material)],
                  [copy.color, factLabel(frame.color)],
                  [copy.width, factLabel(frame.widthClass)],
                ].filter((fact): fact is [string, string] => Boolean(fact[1]))

                return (
                  <li key={frame.id}>
                    <article
                      id={editorial?.comparison.find((item) => item.frameId === frame.id)?.anchorId}
                      className="flex h-full scroll-mt-6 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_16px_40px_-30px_rgba(15,23,42,0.6)]"
                    >
                      <div className="relative aspect-[4/3] bg-slate-50">
                        <ShopperImage src={frame.imageUrl} publicImagePage={imagePage(frame.imageUrl, 'product')} alt={frame.name}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" />
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="font-semibold text-slate-950">{frame.name}</h3>
                        <p className="mt-1 text-xs font-medium uppercase tracking-[0.12em] text-slate-500">{frame.brand || merchant.name}</p>
                        {facts.length > 0 ? (
                          <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                            {facts.map(([label, value]) => <li key={label}><span className="font-semibold text-slate-800">{label}:</span> {value}</li>)}
                          </ul>
                        ) : null}
                        {price ? <p className="mt-4 text-sm font-semibold text-slate-950">{price}</p> : null}
                        {!isArchivedCampaign && frame.productUrl ? (
                          <a
                            {...externalLinkProps(frame.productUrl, experience.type, experience.slug, 'product')}
                            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold underline-offset-2 hover:underline"
                            style={{ color: brandAccent }}
                          >
                            {copy.product} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </article>
                  </li>
                )
              })}
            </ul>
          </section>
          {editorial ? <ExperienceDiscoveryEditorial editorial={editorial} /> : null}
        </section>

        <div className="mt-10 px-1 sm:px-2">
          {isArchivedCampaign && archivedCampaignCopy && merchant.hasActivePublicStore ? (
            <a
              href={`/${encodeURIComponent(locale)}/store/${encodeURIComponent(merchant.slug)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-slate-500"
            >
              {archivedCampaignCopy.storeLink}
            </a>
          ) : !isArchivedCampaign && merchant.websiteUrl ? (
            <a
              {...externalLinkProps(merchant.websiteUrl, experience.type, experience.slug, 'merchant')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 transition hover:text-slate-950"
            >
              {copy.visit.replace('{name}', () => merchant.name)} <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </main>
  )
}

