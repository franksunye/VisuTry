import { sampleCopy } from '@/components/marketing/sampleCopy'
import { GlassesMerchantDemo } from '@/components/business/BuyerGuideDemoLink'
import { GeoTaskFacts } from '@/components/seo/GeoTaskFacts'
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { GlassesSample, GlassesHandoff } from '@/components/try-on/GlassesSample'
import sample from '@/components/try-on/GlassesSample.module.css'
import { PRICE_CONFIG, QUOTA_CONFIG } from '@/config/pricing'
import { StudioIntro, StudioBar } from "@/components/try-on/Studio"
import { TryOnGate } from "@/components/try-on/TryOnGate"
import { generateStructuredData } from "@/lib/seo"
import { Metadata } from 'next'
import { TryOnType, getTryOnConfig, urlToTryOnType, getAllTryOnTypes, tryOnTypeToUrl } from "@/config/try-on-types"
import Link from "next/link"
import { CheckCircle2, CreditCard, Image, Shield, Upload } from "lucide-react"
import { ModelTryOnSlides } from "@/components/marketing/ModelTryOnSlides"
import { TryOnStartLink } from "@/components/try-on/TryOnStartLink"
import { RouteMessagesProvider } from "@/components/i18n/RouteMessagesProvider"
import { GrowthFunnelLink } from "@/components/analytics/GrowthFunnelLink"
import { getTranslations, setRequestLocale } from "next-intl/server"

interface TryOnPageProps {
  params: {
    locale: string
    type: string
  }
}

// Generate metadata dynamically based on try-on type
export async function generateMetadata({ params }: TryOnPageProps): Promise<Metadata> {
  setRequestLocale(params.locale)
  const marketingT = await getTranslations({ locale: params.locale, namespace: 'marketing.tryOnLanding' })
  const tryOnType = urlToTryOnType(params.type)
  
  if (!tryOnType) {
    return {
      title: marketingT('notFoundTitle'),
      description: marketingT('notFoundDescription')
    }
  }

  const config = getTryOnConfig(tryOnType)

  if (tryOnType === "GLASSES") {
    return {
      title: marketingT('metaTitle'),
      description: marketingT('metaDescription'),
      alternates: {
        canonical: `https://www.visutry.com/${params.locale}/try-on/glasses`,
      },
      openGraph: {
        title: marketingT('metaTitle'),
        description: marketingT('ogDescription'),
        url: `https://www.visutry.com/${params.locale}/try-on/glasses`,
        type: "website",
        images: [{
          url: 'https://www.visutry.com/assets/consumer15/wire.webp',
          width: 768,
          height: 768,
          alt: params.locale === 'en'
            ? 'Sample virtual try-on with thin gold frames'
            : `${sampleCopy(params.locale).example} · ${sampleCopy(params.locale).wire}`,
        }],
      },
    }
  }
  
  return {
    title: `${config.displayName} - Virtual Try-On with AI | VisuTry`,
    description: `Upload your photo and try on ${config.name.toLowerCase()} virtually with AI. See how different ${config.name.toLowerCase()} look on you before you buy.`,
  }
}

// Generate static params for all try-on types
export function generateStaticParams() {
  return getAllTryOnTypes().map(type => ({
    type: tryOnTypeToUrl(type)
  }))
}

// Vercel keeps this closed so unknown slugs cannot become ISR entries.
// Cloudflare OpenNext 1.15.1 needs true to dispatch nested generated pages.
export const dynamicParams = process.env.CLOUDFLARE_BUILD === '1'

export default async function TryOnTypePage({ params }: TryOnPageProps) {
  const { locale, type } = params
  setRequestLocale(locale)
  
  // Convert URL type to TryOnType enum
  const tryOnType = urlToTryOnType(type)
  
  // If type is invalid, show 404
  if (!tryOnType) {
    notFound()
  }

  const config = getTryOnConfig(tryOnType)

  // Generate structured data for SEO (used by the gate when authenticated)
  const structuredData = generateStructuredData('softwareApplication', {
    name: `VisuTry - ${config.displayName}`,
    description: `Virtual ${config.name} try-on powered by AI`,
    url: `https://www.visutry.com/${locale}/try-on/${type}`,
  })

  // Render landing + client gate. The gate uses useSession() to decide whether
  // to show the landing (unauthenticated) or the TryOnInterface (authenticated).
  // This avoids calling getServerSession (cookies()) which would force dynamic
  // rendering and trigger a DB query per request.
  return (
    <TryOnGate
      tryOnType={tryOnType}
      structuredData={structuredData}
      landing={
        <PublicTryOnLanding
          locale={locale}
          type={type}
          tryOnType={tryOnType}
        />
      }
    />
  )
}

async function PublicTryOnLanding({
  locale,
  type,
  tryOnType,
}: {
  locale: string
  type: string
  tryOnType: TryOnType
}) {
  const t = await getTranslations({ locale, namespace: 'marketing.tryOnLanding' })
  const config = getTryOnConfig(tryOnType)
  const isGlasses = tryOnType === "GLASSES"

  const faqItems = isGlasses
    ? [
        {
          question: t('faq.q1Question'),
          answer: t('faq.q1Answer'),
        },
        {
          question: t('faq.q2Question'),
          answer: t('faq.q2Answer'),
        },
        {
          question: t('faq.q3Question'),
          answer: t('faq.q3Answer'),
        },
        {
          question: t('faq.q4Question'),
          answer: t('faq.q4Answer'),
        },
        {
          question: t('faq.q5Question'),
          answer: t('faq.q5Answer'),
        },
        {
          question: t('faq.q6Question'),
          answer: t('faq.q6Answer'),
        },
        {
          question: t('faq.q7Question'),
          answer: t('faq.q7Answer'),
        },
        {
          question: t('faq.q8Question'),
          answer: t('faq.q8Answer'),
        },
        {
          question: t('faq.q9Question'),
          answer: t('faq.q9Answer'),
        },
      ]
    : [
        {
          question: `Can I try on ${config.name.toLowerCase()} online?`,
          answer: `Yes. Upload your photo and a clear ${config.name.toLowerCase()} product image to preview the item with AI.`,
        },
        {
          question: "Do I need to install an app?",
          answer: "No. VisuTry runs in the browser on desktop and mobile.",
        },
      ]

  const studio = isGlasses && locale === 'en'
  const pack = `${QUOTA_CONFIG.CREDITS_PACK} credits for USD ${(PRICE_CONFIG.CREDITS_PACK / 100).toFixed(2)}`
  if (studio) {
    faqItems[8] = {
      question: 'How can I get more try-ons?',
      answer: `Choose the one-time Credits Pack for ${pack}. Credits do not expire and no subscription is required.`,
    }
  }

  const faqSchema = generateStructuredData("faqPage", {
    questions: faqItems,
  })

  const appSchema = generateStructuredData("softwareApplication", {
    name: isGlasses ? "VisuTry AI Glasses Try-On" : `VisuTry - ${config.displayName}`,
    description: isGlasses
      ? "Browser-based AI glasses try-on from a face photo and a glasses product image or screenshot."
      : `Virtual ${config.name} try-on powered by AI.`,
    url: `https://www.visutry.com/${locale}/try-on/${type}`,
  })
  const schemas = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </>
  )

  if (studio) {
    return (
      <main>
        {schemas}
        <StudioBar />
        <Suspense fallback={<GlassesSample />}>
          <GlassesHandoff />
        </Suspense>
        <div className={sample.details}>
          <div className={sample.guide}>
            <div>
              <p className="vt-k">How it works</p>
              <h2>{t('srOnlyTitle')}</h2>
              <p>Face the camera without glasses, in even light. For the frame, crop the picture to show both rims, including the outer corners.</p>
              <p className="mt-4">{t('steps.s3Description')}</p>
              {QUOTA_CONFIG.FREE_TRIAL > 0 && <p className="mt-4">New accounts start with {QUOTA_CONFIG.FREE_TRIAL} {QUOTA_CONFIG.FREE_TRIAL === 1 ? 'credit' : 'credits'}.</p>}
              <Link href="/en/pricing" prefetch={false}>One-time pack · {pack} →</Link>
            </div>
            <GeoTaskFacts task="try-on" />
          </div>
          <section className={sample.faq} aria-label={t('faqTitle')}>
            <div>
              <p className="vt-k">{t('questionsEyebrow')}</p>
              <h2>{t('faqTitle')}</h2>
              <Link href="/en/blog/prescription-glasses-virtual-tryon-guide" prefetch={false}>{t('guideLink')} →</Link>
              <br />
              <Link href="/en/face-shape-detector" prefetch={false}>Check my face shape for free →</Link>
            </div>
            <div>
              {faqItems.map(item => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
          <GlassesMerchantDemo locale={locale} type={type} />
        </div>
      </main>
    )
  }

  const valuePoints = isGlasses
    ? [
        t('valuePoints.p1'),
        t('valuePoints.p2'),
        t('valuePoints.p3'),
      ]
    : [
        `Upload your own ${config.name.toLowerCase()} image`,
        "Preview the item on your photo before buying",
        "Browser-based flow with no app install",
      ]
  const landingSteps = isGlasses
    ? [
        {
          icon: Upload,
          title: t('steps.s1Title'),
          description: t('steps.s1Description'),
        },
        {
          icon: Image,
          title: t('steps.s2Title'),
          description: t('steps.s2Description'),
        },
        {
          icon: Shield,
          title: t('steps.s3Title'),
          description: t('steps.s3Description'),
        },
        {
          icon: CreditCard,
          title: t('steps.s4Title'),
          description: t('steps.s4Description'),
        },
      ]
    : [
        {
          icon: Upload,
          title: `Upload your ${config.name.toLowerCase()} photos`,
          description: `Use a clear personal photo and a ${config.name.toLowerCase()} product image.`,
        },
        {
          icon: Image,
          title: "Preview the look",
          description: "Generate an AI preview before deciding what to buy.",
        },
        {
          icon: Shield,
          title: "Browser-based and private",
          description: "No app install. Your try-on history follows your account retention plan.",
        },
        {
          icon: CreditCard,
          title: "Continue with credits",
          description: "Start free, then use a one-time Credits Pack when you want more AI try-ons.",
        },
      ]

  return (
    <main>
      {schemas}
      {locale === 'en' && <StudioIntro type={type} tryOnType={tryOnType} />}
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">
        {isGlasses && <h1 className="sr-only">{t('srOnlyTitle')}</h1>}
        {isGlasses && (
          <div className="mb-8">
            <RouteMessagesProvider locale={locale} namespaces={['marketing.modelTryOnSlides']}>
              <ModelTryOnSlides locale={locale} mode="glasses" prefetch={false} signInOnGlassesStart />
            </RouteMessagesProvider>
          </div>
        )}

        <section className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
          <div className="max-w-2xl">
          <p className="mb-3 inline-flex items-center rounded-lg border border-blue-200 bg-white px-3 py-1 text-sm font-semibold text-blue-700">
            {t('howItWorks')}
          </p>
          <h2 className="mb-4 text-2xl font-bold leading-tight text-gray-950 md:text-3xl">
            {t('title')}
          </h2>
          <p className="mb-6 text-base leading-7 text-gray-600">
            {t('description')}
          </p>
          <div className="mb-7 grid gap-3">
            {valuePoints.map((item) => (
              <div key={item} className="flex items-start gap-3 text-sm font-medium text-gray-700">
                <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-green-600" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <TryOnStartLink locale={locale} type={type} label={t('startButton')} prefetch={false} />
            {isGlasses && (
              <GrowthFunnelLink
                href={`/${locale}/try-on/glasses/compare`}
                prefetch={false}
                sourcePage={`/try-on/${type}`}
                destination="frame-compare"
                ctaLocation="try-on-landing"
                queryCluster="virtual-glasses-try-on"
                contentCluster="search-tool"
                productPath="frame_compare"
                className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50"
              >
                Compare frames
              </GrowthFunnelLink>
            )}
            <Link
              href={`/${locale}/pricing`}
              prefetch={false}
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50"
            >
              {t('pricingButton')}
            </Link>
          </div>
          <p className="mt-4 text-sm text-gray-500">{t('ctaNote')}</p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white/80 p-4 shadow-sm md:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {landingSteps.map((step) => {
              const Icon = step.icon
              return (
                <div key={step.title} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mb-2 text-base font-semibold text-gray-950">{step.title}</h2>
                  <p className="text-sm leading-6 text-gray-600">{step.description}</p>
                </div>
              )
            })}
          </div>
          <p className="mt-4 rounded-lg bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-900">
            {t('shortlistNotePrefix')}{' '}
            <Link href={`/${locale}/face-shape-detector`} prefetch={false} className="font-semibold text-blue-700 hover:text-blue-900">
              {t('shortlistNoteLink')}
            </Link>
            {' '}{t('shortlistNoteSuffix')}
          </p>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-normal text-blue-600">
              {t('questionsEyebrow')}
            </p>
            <h2 className="text-2xl font-bold text-gray-950">{t('faqTitle')}</h2>
          </div>
          <Link
            href={`/${locale}/blog/prescription-glasses-virtual-tryon-guide`}
            prefetch={false}
            className="text-sm font-semibold text-blue-600 hover:text-blue-800"
          >
            {t('guideLink')}
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {faqItems.map((item) => (
            <details key={item.question} className="rounded-lg border border-gray-200 bg-white p-5">
              <summary className="cursor-pointer text-base font-semibold text-gray-950">
                {item.question}
              </summary>
              <p className="mt-3 text-sm leading-6 text-gray-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>
      <GlassesMerchantDemo locale={locale} type={type} />
      </div>
    </main>
  )
}
