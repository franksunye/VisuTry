'use client'

import { NearbyImage } from '@/components/seo/NearbyImage'
import Image from '@/components/seo/PublicMediaImage'
import Link from 'next/link'
import { StyleExplorerPreview } from './StyleExplorerPreview'
import { PortraitSample } from '@/components/marketing/PortraitSample'
import { useTranslations } from 'next-intl'
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Eye,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react'

interface StyleExplorerMarketingProps {
  locale: string
  signInHref: string
}

const stepImages = [
  { number: '01', image: '/assets/consumer15/pink.webp' },
  { number: '02', image: '/assets/consumer15/frames.webp' },
  { number: '03', image: '/assets/consumer15/rose.webp' },
]

export function StyleExplorerMarketing({ locale, signInHref }: StyleExplorerMarketingProps) {
  if (locale === 'en') return <StyleExplorerPreview signInHref={signInHref} />
  return <LocalizedMarketing locale={locale} signInHref={signInHref} />
}

function LocalizedMarketing({ locale, signInHref }: StyleExplorerMarketingProps) {
  const t = useTranslations('marketing.styleExplorer')
  const steps = [
    {
      ...stepImages[0],
      title: t('steps.s1Title'),
      description: t('steps.s1Description'),
    },
    {
      ...stepImages[1],
      title: t('steps.s2Title'),
      description: t('steps.s2Description'),
    },
    {
      ...stepImages[2],
      title: t('steps.s3Title'),
      description: t('steps.s3Description'),
    },
  ]

  const features = [
    {
      icon: Eye,
      title: t('features.f1Title'),
      description: t('features.f1Description'),
    },
    {
      icon: Sparkles,
      title: t('features.f2Title'),
      description: t('features.f2Description'),
    },
    {
      icon: Cloud,
      title: t('features.f3Title'),
      description: t('features.f3Description'),
    },
  ]

  return (
    <main className="overflow-hidden font-sans bg-[linear-gradient(180deg,#f6f9ff_0%,#ffffff_42%,#f8faff_100%)]">
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-20 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold tracking-wide text-blue-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" /> {t('heroBadge')}
            </span>

            <h1 className="mt-6 text-4xl font-bold tracking-[-0.04em] text-slate-950 sm:text-5xl lg:text-[3.65rem] lg:leading-[1.02]">
              {t('heroTitle')}
            </h1>

            <p className="mt-6 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              {t('heroDescription')}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href={signInHref}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                {t('heroCtaPrimary')} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/${locale}/pricing`}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                {t('heroCtaSecondary')}
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600" /> {t('heroFeature1')}
              </span>
              <span className="inline-flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-blue-600" /> {t('heroFeature2')}
              </span>
            </div>
          </div>

          <PortraitSample locale={locale} initial="rose" priority />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_12px_35px_-24px_rgba(15,23,42,0.45)]">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-base font-bold text-slate-950">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200/80 bg-white/75 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">{t('howItWorksEyebrow')}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              {t('howItWorksTitle')}
            </h2>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {steps.map((step) => (
              <article key={step.number} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_16px_45px_-30px_rgba(15,23,42,0.5)]">
                <div className="p-6 pb-4">
                  <div className="flex items-start gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                      {step.number}
                    </span>
                    <div>
                      <h3 className="font-bold text-slate-950">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-6 text-slate-600">{step.description}</p>
                    </div>
                  </div>
                </div>
                <div className="relative mx-4 mb-4 aspect-[3/2] overflow-hidden rounded-xl bg-slate-50">
                  <NearbyImage>
                    <Image src={step.image} alt="" fill staticOnly className="object-contain" sizes="(min-width: 1024px) 33vw, 100vw" />
                  </NearbyImage>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 overflow-hidden rounded-3xl border border-blue-200 bg-[linear-gradient(110deg,#eff6ff_0%,#ffffff_48%,#eef2ff_100%)] px-7 py-9 sm:px-10 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {t('ctaTitle')}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
              {t('ctaDescription')}
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link
              href={signInHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              {t('ctaPrimary')} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/${locale}/face-shape-detector`}
              className="inline-flex items-center justify-center rounded-xl border border-blue-200 bg-white px-6 py-3.5 text-sm font-bold text-blue-700 transition hover:border-blue-300"
            >
              {t('ctaSecondary')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
