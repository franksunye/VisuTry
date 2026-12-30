import { hasConsumerNavigation, navigationCopy } from '@/components/consumer/navigation'

describe('consumer navigation boundaries', () => {
  test.each(['ar', 'de', 'en', 'es', 'fr', 'id', 'ja', 'pt', 'ru'])('%s uses the same consumer shell', locale => {
    for (const path of ['', '/blog', '/try-on/glasses/compare', '/dashboard/history', '/pricing', '/discover']) {
      expect(hasConsumerNavigation('/' + locale + path)).toBe(true)
    }
    for (const path of ['/business', '/merchant', '/c/shop/event', '/store/shop', '/demo/frames/round', '/try/sku']) {
      expect(hasConsumerNavigation('/' + locale + path)).toBe(false)
    }
    if (locale !== 'en') expect(navigationCopy(locale).signIn).not.toBe('Sign in')
  })
  test.each([null, '/', '/unknown', '/admin', '/en-US'])('excludes %s', path => {
    expect(hasConsumerNavigation(path)).toBe(false)
  })
})
