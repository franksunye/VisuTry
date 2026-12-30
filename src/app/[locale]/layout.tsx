/**
 * Locale Root Layout
 *
 * This is the root layout for all locale-prefixed routes (e.g. /en, /ar, /ja).
 * It renders <html lang={locale} dir={direction}> with the correct language
 * and text direction attributes baked into the static HTML — no client-side
 * hydration needed, eliminating FOUC for RTL languages.
 *
 * Admin and API routes have their own separate root layouts and do not pass
 * through this file.
 */

import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/noto-sans-arabic/wght.css'
import { locales, localeDirections, type Locale } from '@/i18n'
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics'
import { GoogleTagManager } from '@/components/analytics/GoogleTagManager'
import { generateI18nSEO } from '@/lib/seo'
import { resolvePublicAnalyticsBootstrap } from '@/lib/public-analytics-bootstrap'
import { Metadata } from 'next'
import { ReactNode } from 'react'
import { pickMessages } from '@/components/i18n/RouteMessagesProvider'
import '../globals.css'

type Props = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  setRequestLocale(params.locale)
  const t = await getTranslations({ locale: params.locale, namespace: 'marketing.home' })

  return generateI18nSEO({
    locale: params.locale as Locale,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: '',
  })
}

export default async function LocaleLayout(props: Props) {
  const params = await props.params
  const locale = params.locale
  const { children } = props

  if (!locales.includes(locale as Locale)) {
    notFound()
  }

  // Enable static rendering for this locale (next-intl requirement)
  setRequestLocale(locale)

  const messages = await getMessages({ locale })

  // Keep only the navigation shell in the root client provider. Route-specific
  // client components add their own namespaces at the page boundary, so a blog
  // or pricing visit does not receive face-analysis/store copy as well.
  const clientMessages = pickMessages(messages as Record<string, unknown>, ['common', 'nav', 'footer'])

  const analytics = resolvePublicAnalyticsBootstrap({
    gtmId: process.env.NEXT_PUBLIC_GTM_ID,
    gaId: process.env.NEXT_PUBLIC_GA_ID,
    appEnv: process.env.APP_ENV,
  })

  const direction = localeDirections[locale as Locale]

  return (
    <html lang={locale} dir={direction} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="preconnect" href="https://www.google-analytics.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
      </head>
      <body suppressHydrationWarning>
        {analytics.mode === 'gtm' ? <GoogleTagManager gtmId={analytics.gtmId} /> : null}
        {analytics.mode === 'gtag' ? <GoogleAnalytics gaId={analytics.gaId} locale={locale} /> : null}
        <NextIntlClientProvider messages={clientMessages}>{children}</NextIntlClientProvider>
      </body>
    </html>
  )
}
