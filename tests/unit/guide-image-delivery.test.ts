/** @jest-environment node */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { getImageProps } from 'next/image'
import { publicImageLoader, type PublicMediaIndex } from '../../src/lib/public-image-loader'

it('builds responsive WebP variants for the exact Next guide URLs and selects them in Next srcset', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'guide-media-'))
  try {
    execFileSync(process.execPath, ['--input-type=module', '-e', `
      import { buildGuideMedia } from './scripts/build-public-media.mjs'
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      const output = process.argv[1]
      const manifest = await buildGuideMedia(output)
      writeFileSync(join(output, 'index.json'), JSON.stringify(manifest))
    `, dir], { stdio: 'inherit' })
    execFileSync(process.execPath, ['scripts/stage-static-sitemaps.cjs', dir], { stdio: 'inherit' })
    const xml = readFileSync(join(dir, '__discovery/sitemaps/core.xml'), 'utf8')
    const index: PublicMediaIndex = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'))
    expect(Object.keys(index).length).toBeGreaterThanOrEqual(30)
    // Jest normally replaces every PNG with the same stub. Supply the actual
    // generated source keys while rendering the real Hero and section tree.
    const paths = Object.keys(index).filter(key => /VSEO-05[5-8]__/.test(key)).sort()
    expect(paths).toHaveLength(4)
    const previous = process.env.NEXT_PUBLIC_MEDIA_INDEX
    try {
      process.env.NEXT_PUBLIC_MEDIA_INDEX = JSON.stringify(index)
      jest.isolateModules(() => {
        const { createElement } = require('react')
        const { renderToStaticMarkup } = require('react-dom/server')
        jest.doMock('@/config/combination-visual-seo-assets', () => ({
          getCombinationVisualSeoAssets: () => paths.map((src, i) => ({
            id: 'VSEO-' + (55 + i), alt: 'image-' + i, heading: 'Guide', body: 'Details',
            role: i === 0 ? 'hero' : 'why', priority: i === 0, publicPath: src, width: 1448, height: 1086,
          })),
        }))
        const { CombinationVisualSeoHero, CombinationVisualSeoSections } =
          require('../../src/components/seo/CombinationVisualSeoSections')
        const props = { locale: 'en', page: { title: 'Guide', slug: 'best-rectangle-glasses-for-round-face' } }
        const render = (locale: string) => [CombinationVisualSeoHero, CombinationVisualSeoSections]
          .map(component => renderToStaticMarkup(createElement(component, { ...props, locale }))).join('')
        const html = render('en')
        expect(html.match(/<img /g)).toHaveLength(4)
        expect(html).not.toContain('/_next/image')
        for (const src of paths) expect(html).toContain('/public-media/' + index[src].id + '-')
        expect(render('fr')).toBe('')
      })
    } finally {
      jest.dontMock('@/config/combination-visual-seo-assets')
      if (previous === undefined) delete process.env.NEXT_PUBLIC_MEDIA_INDEX
      else process.env.NEXT_PUBLIC_MEDIA_INDEX = previous
    }
    let count = 0
    for (const [src, entry] of Object.entries(index)) {
      expect(src).toMatch(/^\/_next\/static\/media\/VSEO-.+\.png$/)
      expect(xml).toContain('https://www.visutry.com' + src)
      const loader = publicImageLoader(index, src)!
      for (const width of entry.variants) {
        const bytes = readFileSync(join(dir, loader({ width }).split('/').pop()!))
        const image = await sharp(bytes).metadata()
        expect(image.format).toBe('webp')
        expect(image.width).toBe(width)
        expect(width).toBeLessThanOrEqual(entry.nativeWidth!)
        count++
      }
      for (const width of [384, 640, 1200, 2048]) {
        expect(loader({ width })).toMatch(/^\/public-media\/[0-9a-f]{20}-\d+\.webp$/)
      }
      const { props } = getImageProps({ src, alt: 'guide', loader, width: 1200, height: 900,
        sizes: '(max-width: 768px) 100vw, 1120px' })
      expect(props.srcSet).toContain('/public-media/')
      expect(props.srcSet).not.toContain('/_next/image')
      expect(publicImageLoader(index, src + '?private=1')).toBeUndefined()
    }
    console.log('Verified guide sources and variants:', Object.keys(index).length, count)
    expect(publicImageLoader(index, '/api/try-on/task/media/result')).toBeUndefined()
    expect(publicImageLoader(index, 'https://example.com/user.png')).toBeUndefined()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 180000)

it('serves indexed blog art and presets without enlarging or proxying private assets', async () => {
  const root = mkdtempSync(join(tmpdir(), 'public-art-'))
  try {
    execFileSync(process.execPath, ['--input-type=module', '-e', `
      import { buildLocalMedia } from './scripts/build-public-media.mjs'
      import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      import sharp from 'sharp'
      const root = process.argv[1]
      for (const folder of ['blog-covers','home','images/seo','assets/glasses-presets','assets/marketing','assets/face-analysis','assets/consumer15','assets/demo','images/store','experience-heroes','uploads']) {
        mkdirSync(join(root, folder), { recursive: true })
        await sharp({ create: { width: 510, height: 340, channels: 3, background: '#abcdef' } })
          .png({ compressionLevel: 0 }).toFile(join(root, folder, 'cover.png'))
      }
      cpSync('public/experience-heroes', join(root, 'experience-heroes'), { recursive: true })
      cpSync('public/assets/consumer15', join(root, 'assets/consumer15'), { recursive: true })
      cpSync(join(root, 'images/store/cover.png'), join(root, 'images/store/store-hero-shopper.png'))
      writeFileSync(join(root, 'index.json'), JSON.stringify(await buildLocalMedia(root, root)))
    `, root], { stdio: 'inherit' })
    const index: PublicMediaIndex = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'))
    expect(publicImageLoader(index, '/images/store/store-hero-shopper.png')?.({ width: 384 })).toMatch(/^\/public-media\//)
    for (const style of ['statement', 'neutral', 'editorial', 'urban']) {
      const src = '/experience-heroes/' + style + '-eyewear.jpg'
      expect(publicImageLoader(index, src)?.({ width: 384 })).toMatch(/^\/public-media\//)
    }
    expect(index['/experience-heroes/cover.png']).toBeUndefined()
    expect(index['/images/store/cover.png']).toBeUndefined()
    expect(index['/assets/demo/cover.png']).toBeUndefined()
    for (const src of ['/blog-covers/cover.png', '/assets/glasses-presets/cover.png']) {
      const loader = publicImageLoader(index, src)!
      for (const width of [128, 384, 640, 1920, 2048]) {
        const file = loader({ width })
        expect(file).toMatch(/^\/public-media\/[a-f0-9]{20}-\d+\.webp$/)
        const meta = await sharp(join(root, file.split('/').pop()!)).metadata()
        expect(meta.width).toBe(Math.min(width, 510))
        expect(meta.format).toBe('webp')
      }
      const { props } = getImageProps({ src, width: 510, height: 340, loader, alt: 'cover', sizes: '100vw' })
      expect(props.srcSet).not.toContain('/_next/image')
      expect(publicImageLoader(index, src + '?v=private')).toBeUndefined()
    }
    const sampleBytes = (name: string, width: number) => {
      const src = '/assets/consumer15/' + name + '.webp'
      const loader = publicImageLoader(index, src)!
      const url = loader({ width })
      expect(url).toMatch(/^\/public-media\/[a-f0-9]{20}-\d+\.webp$/)
      expect(loader({ width: 2048 })).toBe(src)
      return readFileSync(join(root, url.split('/').pop()!)).length
    }
    const thumbnails = ['self', 'amber', 'noir', 'wire', 'rose']
      .reduce((sum, name) => sum + sampleBytes(name, 96), 0)
    for (const [width, budget] of [[384, 65000], [640, 85000]]) {
      const bytes = sampleBytes('hero', 640) + thumbnails
        + sampleBytes('self', width) + sampleBytes('amber', width)
      expect(bytes).toBeLessThan(budget)
    }
    // The third editorial card shares the hero. The frame sprite is a single static file.
    const sprite = readFileSync('public/assets/consumer15/frames.webp').length
    for (const [hero, sun, pink, budget] of [
      [640, 640, 384, 100000], [1200, 1080, 640, 200000],
      [1080, 640, 640, 180000], [1200, 828, 828, 200000],
    ]) {
      const initial = sprite + sampleBytes('hero', hero) + sampleBytes('sun', sun) + sampleBytes('pink', pink)
      expect(initial).toBeLessThan(budget)
    }
    expect(publicImageLoader(index, '/assets/consumer15/frames.webp')).toBeUndefined()
    expect(publicImageLoader(index, '/uploads/cover.png')).toBeUndefined()
  } finally { rmSync(root, { recursive: true, force: true }) }
})
