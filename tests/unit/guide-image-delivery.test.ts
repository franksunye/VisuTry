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
