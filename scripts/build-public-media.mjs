// Same URLs in both deployments. Generate only repository-owned images,
// never remote URLs, uploads, Next bundles or user media.
import readGuideFigures from './read-guide-figures.cjs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const sharp = createRequire(import.meta.url)('sharp')
const widths = [64, 96, 128, 256, 384, 640, 828, 1080, 1200]
const storefront = {
  'experience-heroes': ['editorial-eyewear.jpg', 'neutral-eyewear.jpg', 'statement-eyewear.jpg', 'urban-eyewear.jpg'],
  'assets/demo': ['veyra-hero.webp'],
  'images/store': ['store-hero-shopper.png', 'store-owner-dashboard.png', 'store-shopper-experience.png'],
}
const sources = ['blog-covers', 'home', 'images/seo', 'assets/glasses-presets', 'assets/marketing', 'assets/face-analysis', 'assets/consumer15', ...Object.keys(storefront)]

// Generate only the reviewed local PNG imports in the editorial registry.
// The same content hash, resize policy and encoder run on both platforms.
export async function buildGuideMedia(directory) {
  const manifest = {}
  const figures = await readGuideFigures()
  for (const [file, figure] of figures) {
    const input = await fs.readFile(file)
    const image = sharp(input)
    const meta = await image.metadata()
    if (meta.pages > 1 || !meta.width || meta.orientation > 1) continue
    const id = createHash('sha256').update('guide-v1:').update(input).digest('hex').slice(0, 20)
    const variants = []
    const sizes = new Set([...widths, 1920, 2048].map(width => Math.min(width, meta.width)))
    for (const width of sizes) {
      const bytes = await image.clone().resize({ width, withoutEnlargement: true })
        .webp({ quality: 85, effort: 3 }).toBuffer()
      if (bytes.length >= input.length) continue
      await fs.writeFile(path.join(directory, id + '-' + width + '.webp'), bytes)
      variants.push(width)
    }
    if (variants.length) manifest[figure.src] = { id, variants, nativeWidth: meta.width }
  }
  return manifest
}

export async function buildPublicMedia(root, output) {
  const directory = path.join(output, 'public-media')
  await fs.rm(directory, { recursive: true, force: true })
  await fs.mkdir(directory, { recursive: true })
  const manifest = await buildLocalMedia(root, directory)
  Object.assign(manifest, await buildGuideMedia(directory))
  const count = Object.values(manifest).reduce((sum, entry) => sum + entry.variants.length, 0)
  console.log('Public image variants:', count, 'for', Object.keys(manifest).length, 'sources')
  return manifest
}

export async function buildLocalMedia(root, directory) {
  const manifest = {}
  for (const folder of sources) {
    const base = path.join(root, folder)
    for (const name of (await fs.readdir(base, { recursive: true })).sort()) {
      if (storefront[folder] && !storefront[folder].includes(name)) continue
      if (folder === 'assets/consumer15' && !/^(hero|self|amber|noir|wire|rose|sun|pink)\.webp$/.test(name)) continue
      const src = '/' + folder + '/' + name.split(path.sep).join('/')
      if (!/^\/[a-zA-Z0-9_/-]+\.(jpe?g|webp|png)$/i.test(src)) continue
      if (src.includes('/demo-v1/') || src.endsWith('/visutry-new-logo.png')) continue
      const file = path.join(base, name)
      if (!(await fs.lstat(file)).isFile()) continue
      const input = await fs.readFile(file)
      const id = createHash('sha256').update('v1:').update(input).digest('hex').slice(0, 20)
      const image = sharp(input)
      const meta = await image.metadata()
      if (meta.pages > 1 || !meta.width) continue
      const originalWidth = meta.autoOrient?.width || meta.width
      const variants = []
      // Include the native slot for small presets and bound high-DPI cover requests.
      const editorial = folder === 'blog-covers' || folder === 'assets/glasses-presets'
      const sizes = editorial
        ? new Set([...widths, 1920, 2048].map(width => Math.min(width, originalWidth)))
        : widths.filter(width => width < originalWidth)
      for (const width of sizes) {
        const bytes = await image.clone().rotate().resize({ width, withoutEnlargement: true })
          .webp({ quality: 83, effort: 3 }).toBuffer()
        if (bytes.length >= input.length) continue
        await fs.writeFile(path.join(directory, id + '-' + width + '.webp'), bytes)
        variants.push(width)
      }
      if (variants.length) manifest[src] = editorial ? { id, variants, nativeWidth: originalWidth } : { id, variants }
    }
  }
  return manifest
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const index = '.public-media-index.json'
  await fs.rm(index, { force: true })
  const manifest = await buildPublicMedia('public', 'public')
  await fs.writeFile(index, JSON.stringify(manifest))
}
