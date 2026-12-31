import type { Metadata } from 'next'
import ui from '@/components/face-analysis/FaceStudio.module.css'
import Link from '@/components/layout/PublicLink'
import { ArrowRight, CheckCircle2, LockKeyhole, ScanFace, ShieldCheck } from 'lucide-react'
import { FreeFaceShapeDetector } from '@/components/face-shape/FreeFaceShapeDetector'
import type { Locale } from '@/i18n'
import { generateI18nSEO, generateStructuredData } from '@/lib/seo'
import { getFaceShapeSeoCopy } from '@/config/face-shape-seo-locales'
import { B01VisualSeoSections } from '@/components/seo/B01VisualSeoSections'
import { DetectorShapeGuideLinks } from '@/components/seo/DetectorShapeGuideLinks'

interface FaceShapeDetectorPageProps {
  params: { locale: string }
}

export const dynamic = 'force-static'

export async function generateMetadata({ params }: FaceShapeDetectorPageProps): Promise<Metadata> {
  const copy = getFaceShapeSeoCopy(params.locale)
  return generateI18nSEO({
    locale: params.locale as Locale,
    title: copy.detector.metaTitle,
    description: copy.detector.metaDescription,
    pathname: '/face-shape-detector',
  })
}

export default function FaceShapeDetectorPage({ params }: FaceShapeDetectorPageProps) {
  const locale = params.locale
  // The English tool renders its own H1 in both upload and result states.
  const GuideHeading = locale === 'en' ? 'h2' : 'h1'
  const copy = getFaceShapeSeoCopy(locale)
  const faqSchema = generateStructuredData('faqPage', { questions: copy.detector.faq })
  const appSchema = generateStructuredData('softwareApplication', {
    name: copy.detector.title,
    url: `https://www.visutry.com/${locale}/face-shape-detector`,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Web Browser',
    description: copy.detector.metaDescription,
    featureList: [
      'No login or credits required',
      'Photo processed in browser memory',
      'Seven face-shape categories',
      'Live facial landmark mesh',
      'Six visualized measurement details',
      'Input quality and pose checks',
    ],
  })
  const howToSchema = generateStructuredData('howTo', {
    name: copy.detector.title,
    description: copy.detector.intro,
    totalTime: 'PT1M',
    steps: [
      ...copy.detector.tips.slice(0, 3).map((text, index) => ({ name: `${index + 1}`, text })),
    ],
  })

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />
      <main className={locale === 'en' ? 'bg-white' : 'bg-white text-[#091e3e] [overflow-wrap:anywhere] [&_article]:rounded-2xl [&_article]:bg-white [&_h2]:text-[#091e3e] [&_h3]:text-[#091e3e]'}>
        {locale === 'en' && <FreeFaceShapeDetector locale={locale} />}
        <section className={locale === 'en' ? ui.guides : 'mx-auto max-w-[1328px] px-5 py-6 md:px-10 md:py-12'}>
          <div className="mx-auto mb-9 max-w-4xl text-center">
            <p className={locale === 'en' ? 'mb-3 inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-1 text-sm font-semibold text-blue-700 shadow-sm' : 'mb-3 inline-flex items-center gap-2 text-sm font-semibold text-[#154fe4]'}>
              <ScanFace className="h-4 w-4" />
              {copy.detector.badge}
            </p>
            <GuideHeading className={locale === 'en' ? `${ui.guideTitle} mb-4 text-4xl font-bold leading-tight text-gray-950 md:text-6xl` : 'mb-4 text-balance text-3xl font-semibold leading-tight text-[#091e3e] sm:text-4xl lg:text-6xl'}>
              {copy.detector.title}
            </GuideHeading>
            <p className={locale === 'en' ? 'mx-auto max-w-3xl text-lg leading-8 text-gray-600' : 'mx-auto max-w-3xl text-base leading-6 text-[#465972] sm:text-lg sm:leading-8'}>
              {copy.detector.intro}
            </p>
          </div>

          {locale !== 'en' && <FreeFaceShapeDetector locale={locale} />}

          <section className="mt-6 md:mt-10" aria-label="Detector trust and method">
            <div className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 md:hidden">
              {copy.detector.trust.map(({ title }, index) => {
                const Icon = [LockKeyhole, ScanFace, ShieldCheck][index]
                return (
                  <div
                    key={title}
                    className="flex items-center gap-2.5 border-b border-gray-100 py-2.5 last:border-b-0"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-blue-600" />
                    <span className="text-sm font-medium text-gray-800">{title}</span>
                  </div>
                )
              })}
            </div>

            <div className="hidden gap-4 md:grid md:grid-cols-3">
              {copy.detector.trust.map(({ title, text }, index) => {
                const Icon = [LockKeyhole, ScanFace, ShieldCheck][index]
                return (
                  <article key={title} className="rounded-lg border border-gray-200 bg-white p-5">
                    <Icon className="mb-3 h-5 w-5 text-blue-600" />
                    <h2 className="mb-2 font-semibold text-gray-950">{title}</h2>
                    <p className="text-sm leading-6 text-gray-600">{text}</p>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="mt-12 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <article className="rounded-lg border border-gray-200 bg-white p-6">
              <h2 className="mb-4 text-2xl font-bold text-gray-950">{copy.detector.tipsTitle}</h2>
              <ul className="grid gap-3 text-sm leading-6 text-gray-700">
                {copy.detector.tips.map((item) => (
                  <li key={item} className="flex gap-2">
                    <CheckCircle2 className="mt-1 h-4 w-4 flex-shrink-0 text-green-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="rounded-lg border border-gray-200 bg-gray-50 p-6">
              <h2 className="mb-3 text-2xl font-bold text-gray-950">{copy.detector.manualTitle}</h2>
              <p className="mb-5 text-sm leading-6 text-gray-600">
                {copy.detector.manualText}
              </p>
              <Link href={`/${locale}/face-shape-measurement`} className="inline-flex items-center gap-2 font-semibold text-blue-700 hover:text-blue-900">
                {copy.detector.manualLink} <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          </section>

          <B01VisualSeoSections locale={locale} pagePath="/face-shape-detector" />
          {locale === 'en' ? <DetectorShapeGuideLinks /> : null}

          {locale === 'ja' ? (
            <section aria-labelledby="detector-glasses-next-step" className="mt-12 rounded-lg border border-gray-200 bg-white p-6">
              <h2 id="detector-glasses-next-step" className="text-2xl font-bold leading-relaxed text-gray-950">
                顔型の結果を、メガネ選びに使う
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-gray-700">
                顔型は候補を絞る目安です。次は、丸型と長方形など印象の違うフレームを比べ、幅・ブリッジ・掛け心地も確認しましょう。
                同じ顔で4種類のフレームを比べる例から、見た目の違いとサイズの確認方法を紹介します。
              </p>
              <Link href="/ja/find-glasses-for-my-face#frame-selection-example" className="mt-4 inline-flex items-center gap-2 font-semibold text-blue-700 underline decoration-blue-200 underline-offset-4 hover:text-blue-900">
                フレームを比べる例と、メガネの選び方を見る <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
            </section>
          ) : null}

          <section className="mt-12">
            <h2 className="mb-5 text-2xl font-bold text-gray-950">{copy.detector.faqTitle}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {copy.detector.faq.map((item) => (
                <article key={item.question} className="rounded-lg border border-gray-200 bg-white p-5">
                  <h3 className="mb-2 font-semibold text-gray-950">{item.question}</h3>
                  <p className="text-sm leading-6 text-gray-600">{item.answer}</p>
                </article>
              ))}
            </div>
          </section>
        </section>
      </main>
    </>
  )
}
