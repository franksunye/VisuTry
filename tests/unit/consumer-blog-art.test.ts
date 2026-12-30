/** @jest-environment node */
import sharp from 'sharp'
import { locales } from '@/i18n'
import { blogArt, blogShareAlt } from '@/config/blog-art'
import { getEditorialImagePaths } from '@/config/editorial-image-discovery'
import { blogPostPath, blogShareImage, getAllBlogPosts, getBlogArticleLocales } from '@/lib/blog'
import { GET } from '@/app/sitemaps/blog.xml/route'

describe('Consumer 1.5 editorial imagery', () => {
  it('keeps 118 canonical articles, the single English fallback and all translated cards', async () => {
    const posts = await getAllBlogPosts()
    expect(posts.reduce((sum, p) => sum + getBlogArticleLocales(p.slug).length, 0)).toBe(118)
    expect(blogShareImage).toBe('/blog-covers/visutry-consumer15.jpg')
    for (const locale of locales) {
      const localized = await getAllBlogPosts(locale)
      expect(localized).toHaveLength(14)
      expect(blogShareAlt[locale]).toBeTruthy()
      for (const article of localized) {
        expect(article.coverAlt).toBeTruthy()
        expect(article.coverImage).not.toMatch(/Sophia|face-shape-guide\.jpg|glasses-frame-a-vs-b\.webp|compare-four-glasses-frames\.webp/)
        const owner = article.slug === 'rayban-glasses-virtual-tryon-guide' ? 'en' : locale
        expect(blogPostPath(locale, article.slug)).toBe('/' + owner + '/blog/' + article.slug)
      }
    }
  })

  it('publishes only the local comparison figures on the translated selection pages', () => {
    expect(getEditorialImagePaths('/find-glasses-for-my-face', 'ja')).toEqual([blogArt['find-perfect-glasses-online-guide'].src])
    expect(getEditorialImagePaths('/find-glasses-for-my-face', 'ar')).toEqual([blogArt['how-to-choose-glasses-for-your-face'].src])
    expect(getEditorialImagePaths('/find-glasses-for-my-face', 'fr')).toEqual([])
  })

  it('matches the rendered dimensions and sitemap to each text-free illustration', async () => {
    const xml = await (await GET()).text()
    expect(xml.match(/<url>/g)).toHaveLength(118)
    expect(xml).not.toContain('/blog/best-glasses-for-face-shapes-guide')
    const guides = Object.entries(blogArt).filter(([, image]) => image.src.endsWith('-c15.webp'))
    expect(guides).toHaveLength(4)
    for (const [slug, image] of guides) {
      const { width, height } = await sharp('public' + image.src).metadata()
      expect([width, height]).toEqual([image.width, image.height])
      for (const locale of locales) {
        const path = '/blog/' + slug
        const entry = xml.split('<url>').find(item => item.includes('/' + locale + path + '</loc>'))
        expect(entry).toContain(image.src + '</image:loc>')
        expect(getEditorialImagePaths(path, locale)).toHaveLength(
          locale === 'en' && slug === 'ai-face-analysis-for-glasses-guide' ? 2 : 1,
        )
      }
    }
  })
})
