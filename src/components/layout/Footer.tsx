'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Glasses, Mail, Twitter, Github } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { getValidLocale } from '@/i18n'
import { footerNavigation } from './footer-navigation'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'

export function Footer() {
  const params = useParams()
  const locale = getValidLocale(typeof params?.locale === 'string' ? params.locale : undefined)
  const labels = footerNavigation[locale]
  const currentYear = new Date().getFullYear()
  const t = useTranslations('footer')
  const linkLabel = (key: keyof typeof labels) => {
    const message = `links.${key}`
    const translated = t.has(message) ? t(message).trim() : ''
    return translated || labels[key]
  }

  return (
    <footer className="bg-white/80 backdrop-blur-sm border-t border-gray-200 mt-auto">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 mb-8 [overflow-wrap:anywhere] md:grid-cols-4 lg:grid-cols-6 lg:gap-8">
          {/* Brand Section */}
          <div className="col-span-full lg:col-span-2">
            <div className="flex items-center mb-4">
              <Glasses className="w-8 h-8 text-blue-600 me-2" />
              <span className="text-xl font-bold text-gray-800">VisuTry</span>
            </div>
            <p className="text-gray-600 text-sm mb-6">
              {t('tagline')}
            </p>
            <div className="flex gap-x-4">
              <a
                href="https://twitter.com/visutry"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-600 hover:text-blue-600 transition-colors"
                aria-label="Twitter"
              >
                <Twitter className="w-5 h-5" />
              </a>
              <a
                href="https://github.com/franksunye/VisuTry"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-600 hover:text-gray-900 transition-colors"
                aria-label="GitHub"
              >
                <Github className="w-5 h-5" />
              </a>
              <a
                href="mailto:support@visutry.com"
                className="text-gray-600 hover:text-blue-600 transition-colors"
                aria-label={labels.email}
              >
                <Mail className="w-5 h-5" />
              </a>
            </div>
            <div className="mt-5 max-w-fit">
              {typeof params?.locale === 'string' && <LanguageSwitcher />}
            </div>
          </div>

          {/* Products */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-4">{linkLabel('products')}</h3>
            <ul className="flex flex-col gap-y-2">
              <li>
                <Link href={`/${locale}/face-shape-detector`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('faceShapeDetectorShort')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/face-analysis`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('faceAnalysisShort')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/try-on/glasses`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('virtualTryOnShort')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/try-on/glasses/compare`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('frameCompareShort')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/style-explorer`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('styleExplorerShort')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Explore */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-4">{linkLabel('explore')}</h3>
            <ul className="flex flex-col gap-y-2">
              <li>
                <Link href={`/${locale}/discover`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('discoverBrands')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/blog`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('blog')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/glasses-for-face-shape`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('faceShapeGuide')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/faq`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('faq')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Business */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-4">{linkLabel('businessSection')}</h3>
            <ul className="flex flex-col gap-y-2">
              <li>
                <Link href={`/${locale}/business`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('forEyewearBusinesses')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/business/store`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('visutryStore')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-4">{linkLabel('legal')}</h3>
            <ul className="flex flex-col gap-y-2">
              <li>
                <Link href={`/${locale}/privacy`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('privacyShort')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/terms`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('termsShort')}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/refund`} prefetch={false} className="text-gray-600 hover:text-blue-600 text-sm transition-colors">
                  {linkLabel('refundsShort')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-gray-200 pt-6">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-gray-600 text-sm">
              {t('copyright', { year: currentYear })}
            </p>
            <p className="text-gray-500 text-xs mt-2 md:mt-0">
              {t('madeWith')}
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
