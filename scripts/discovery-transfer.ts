// Build-only transfer. The Next deployment is the sole producer. Never
// rebuild pages at Cloudflare or request a visitor-facing URL to fill a pack.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { validSnapshotHtml } from '../cloudflare-router/blog-snapshots'
import { snapshotPaths } from '../cloudflare-router/discovery-documents'

const root = 'https://visutry.vercel.app/__blog-snapshots/'
const digest = (body: Buffer) => createHash('sha256').update(body).digest('hex')
const batchSize = 16
const maxBatchBytes = 48 * 1024 * 1024
const releaseName = 'discovery-v1.json'
type Release = { revision: string; paths: string[]; hashes: string[] }
type Lookup = (input: Request) => Promise<Response>

export function packDiscovery(directory: string, revision: string, paths: string[]) {
  const hashes: string[] = []
  for (let i = 0; i < paths.length; i += batchSize) {
    const pages = paths.slice(i, i + batchSize).map(path => {
      if (!snapshotPaths.has(path)) throw new Error('Unreviewed discovery document')
      return JSON.parse(readFileSync(join(directory, path + '.json'), 'utf8'))
    })
    const compressed = gzipSync(JSON.stringify(pages))
    const hash = digest(compressed)
    writeFileSync(join(directory, 'batch-' + hash + '.json'), JSON.stringify(compressed.toString('base64')))
    hashes.push(hash)
  }
  writeFileSync(join(directory, releaseName), JSON.stringify({ revision, paths, hashes }))
}

async function read(name: string, send: Lookup) {
  const result = await send(new Request(root + name, {
    redirect: 'error', signal: AbortSignal.timeout(12000), headers: { accept: 'application/json' },
  }))
  const h = result.headers
  if (result.status !== 200 || result.redirected || h.has('location') || h.has('set-cookie') ||
      h.has('content-range') || /private|no-store/i.test(h.get('cache-control') || '') ||
      !/^application\/json\b/i.test(h.get('content-type') || '') ||
      !/\bnoindex\b/i.test(h.get('x-robots-tag') || '') ||
      Number(h.get('content-length')) > maxBatchBytes) {
    await result.body?.cancel()
    throw new Error('Discovery release unavailable')
  }
  return result.json()
}

export async function importDiscovery(output: string, revision: string, send: Lookup = fetch) {
  if (!/^[a-f0-9]{40}$/.test(revision)) throw new Error('Invalid revision')
  const manifest = await read(releaseName, send) as Release
  const { paths, hashes } = manifest
  if (manifest.revision !== revision || !Array.isArray(paths) || !paths.length ||
      paths.length > snapshotPaths.size || new Set(paths).size !== paths.length ||
      !paths.every(path => snapshotPaths.has(path)) || !Array.isArray(hashes) ||
      hashes.length !== Math.ceil(paths.length / batchSize) ||
      !hashes.every(hash => typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash))) {
    throw new Error('Waiting for matching discovery release')
  }
  // Keep the temporary directory outside the asset root until the complete
  // batch set and a second production manifest check have both passed.
  const pending = join(dirname(output), 'pending-discovery')
  const dest = join(output, '__discovery/pages')
  rmSync(pending, { recursive: true, force: true })
  try {
    for (let i = 0; i < hashes.length; i++) {
      const encoded = await read('batch-' + hashes[i] + '.json', send)
      if (typeof encoded !== 'string' || encoded.length > maxBatchBytes) throw new Error('Invalid batch')
      const compressed = Buffer.from(encoded, 'base64')
      if (digest(compressed) !== hashes[i]) throw new Error('Batch integrity mismatch')
      const pages = JSON.parse(gunzipSync(compressed, { maxOutputLength: maxBatchBytes }).toString('utf8'))
      const expected = paths.slice(i * batchSize, (i + 1) * batchSize)
      if (!Array.isArray(pages) || pages.length !== expected.length) throw new Error('Incomplete batch')
      for (const [index, path] of expected.entries()) {
        const page = pages[index]
        if (page?.revision !== revision || page.path !== path || typeof page.html !== 'string' ||
            !validSnapshotHtml(path, page.html)) throw new Error('Mismatched discovery page')
        const file = join(pending, path + '.json')
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, JSON.stringify({ revision, path, html: page.html }))
      }
    }
    const final = await read(releaseName, send)
    if (JSON.stringify(final) !== JSON.stringify(manifest)) throw new Error('Production changed during transfer')
    mkdirSync(dirname(dest), { recursive: true })
    renameSync(pending, dest)
    return paths.length
  } finally { rmSync(pending, { recursive: true, force: true }) }
}
