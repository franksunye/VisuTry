'use client'

import { useMemo } from 'react'
import { PortraitSample } from './PortraitSample'
import Link from 'next/link'
import { ArrowRight, Glasses, Grid2X2, ScanFace, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/utils/cn'
import { TryOnStartLink } from '@/components/try-on/TryOnStartLink'

type ShowcaseMode = 'home' | 'glasses' | 'compare' | 'face'

interface ModelTryOnSlidesProps {
  locale: string
  mode?: ShowcaseMode
  compact?: boolean
  preloadFirstImage?: boolean
  /** Public pages disable speculative route fetching; app pages keep the default. */
  prefetch?: boolean
  /** Only the signed-out public Try-On landing should send the hero CTA to sign-in. */
  signInOnGlassesStart?: boolean
}

const modeSteps: Record<ShowcaseMode, Array<{ icon: typeof ScanFace; key: string }>> = {
  home: [
    { icon: Glasses, key: 'modes.home.step1' },
    { icon: Grid2X2, key: 'modes.home.step2' },
  ],
  glasses: [
    { icon: Sparkles, key: 'modes.glasses.step1' },
    { icon: ScanFace, key: 'modes.glasses.step2' },
    { icon: Grid2X2, key: 'modes.glasses.step3' },
  ],
  compare: [
    { icon: Grid2X2, key: 'modes.compare.step1' },
    { icon: Sparkles, key: 'modes.compare.step2' },
    { icon: ScanFace, key: 'modes.compare.step3' },
  ],
  face: [
    { icon: ScanFace, key: 'modes.face.step1' },
    { icon: Grid2X2, key: 'modes.face.step2' },
    { icon: Sparkles, key: 'modes.face.step3' },
  ],
}

const PRIMARY_CTA_CLASS = 'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700'

const fitDisclaimers: Record<string, string> = {
  en: 'Visual preview only. Confirm frame width, bridge width, temple length, prescription compatibility, and the seller\'s return policy before buying.',
  fr: 'Aperçu visuel uniquement. Vérifiez la largeur de la monture, le pont, la longueur des branches, la compatibilité avec votre correction et la politique de retour du vendeur avant l’achat.',
  ru: 'Это только визуальный предварительный просмотр. Перед покупкой уточните ширину оправы, ширину моста, длину заушников, совместимость с рецептом и условия возврата продавца.',
  de: 'Nur eine visuelle Vorschau. Prüfen Sie vor dem Kauf Fassungsbreite, Stegbreite, Bügellänge, Eignung für Ihre Sehstärke und die Rückgabebedingungen des Verkäufers.',
  pt: 'Apenas uma prévia visual. Antes de comprar, confirme a largura da armação, a ponte, o comprimento das hastes, a compatibilidade com a receita e a política de devolução do vendedor.',
  id: 'Hanya pratinjau visual. Sebelum membeli, pastikan lebar bingkai, lebar jembatan, panjang tangkai, kompatibilitas resep, dan kebijakan pengembalian penjual.',
  ja: 'これは見た目のプレビューです。購入前に、フレーム幅、ブリッジ幅、テンプル長、度数対応、販売店の返品条件を確認してください。',
  es: 'Solo es una vista previa visual. Antes de comprar, confirma el ancho de la montura, el puente, la longitud de las varillas, la compatibilidad con tu graduación y la política de devolución del vendedor.',
  ar: 'هذه معاينة بصرية فقط. قبل الشراء، تحقّق من عرض الإطار وعرض الجسر وطول الذراعين وتوافق العدسات الطبية وسياسة الإرجاع لدى البائع.',
}

export function ModelTryOnSlides({
  locale,
  mode = 'home',
  compact = false,
  preloadFirstImage = true,
  prefetch = true,
  signInOnGlassesStart = false,
}: ModelTryOnSlidesProps) {
  const t = useTranslations('marketing.modelTryOnSlides')
  const steps = modeSteps[mode]
  const heroClassName = useMemo(
    () => cn(
      'grid gap-7 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center',
      compact ? 'lg:p-6' : 'lg:p-8',
    ),
    [compact],
  )

  return (
    <section className={heroClassName}>
      <div>
        <p className="mb-3 inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
          {t(`modes.${mode}.eyebrow`)}
        </p>
        <h2 className={cn('font-bold leading-tight text-gray-950', compact ? 'text-2xl md:text-3xl' : 'text-3xl md:text-4xl')}>
          {t(`modes.${mode}.title`)}
        </h2>
        <p className="mt-4 max-w-xl text-base leading-7 text-gray-600">
          {t(`modes.${mode}.description`)}
        </p>
        {mode === 'glasses' && (
          <p className="mt-3 max-w-xl text-sm leading-6 text-gray-500">
            {fitDisclaimers[locale] ?? fitDisclaimers.en}
          </p>
        )}
        <div className={cn('mt-6 grid gap-3', mode === 'home' ? 'sm:grid-cols-2' : 'sm:grid-cols-3')}>
          {steps.map((step) => {
            const Icon = step.icon
            return (
              <div key={step.key} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <Icon className="mb-2 h-4 w-4 text-blue-600" />
                <p className="text-sm font-semibold text-gray-800">{t(step.key)}</p>
              </div>
            )
          })}
        </div>
        <div className="mt-7 flex flex-col flex-wrap gap-3 sm:flex-row">
          {mode === 'glasses' && signInOnGlassesStart ? (
            <TryOnStartLink
              locale={locale}
              type="glasses"
              label={t(`modes.${mode}.ctaLabel`)}
              className={PRIMARY_CTA_CLASS}
              prefetch={false}
            />
          ) : (
            <Link
              href={{
                home: `/${locale}/try-on/glasses`,
                glasses: `/${locale}/try-on/glasses`,
                compare: `/${locale}/try-on/glasses/compare`,
                face: `/${locale}/face-analysis`,
              }[mode]}
              prefetch={prefetch}
              className={PRIMARY_CTA_CLASS}
            >
              {t(`modes.${mode}.ctaLabel`)}
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          <Link
            href={{
              home: `/${locale}/try-on/glasses/compare`,
              glasses: `/${locale}/try-on/glasses/compare`,
              compare: `/${locale}/try-on/glasses`,
              face: `/${locale}/try-on/glasses`,
            }[mode]}
            prefetch={prefetch}
            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-bold text-gray-700 hover:border-blue-300 hover:text-blue-700"
          >
            {t(`modes.${mode}.secondaryLabel`)}
          </Link>
        </div>
      </div>

      <PortraitSample locale={locale} priority={preloadFirstImage} home={mode === 'home'} />
    </section>
  )
}
