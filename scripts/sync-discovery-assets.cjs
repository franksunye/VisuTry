// Workers Builds can finish before the corresponding Vercel deployment.
// Give the producer a bounded head start, with no secrets or deployment APIs.
require('tsx/cjs')
const { importDiscovery } = require('./discovery-transfer.ts')
const { setTimeout: pause } = require('node:timers/promises')

async function sync() {
  const [output, revision] = process.argv.slice(2)
  const deadline = Date.now() + 300000
  let attempts = 0
  do {
    attempts++
    try {
      const count = await importDiscovery(output, revision)
      console.log('Verified Cloudflare discovery assets:', count, revision)
      return
    } catch {
      if (Date.now() + 12000 >= deadline) break
      await pause(12000)
    }
  } while (Date.now() < deadline)
  console.warn('Discovery transfer unavailable after %d attempts. Retaining the Next fallback.', attempts)
}
sync().catch(() => { console.error('Unable to prepare discovery assets'); process.exitCode = 1 })
