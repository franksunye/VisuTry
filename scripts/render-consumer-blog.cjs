// Rebuild the text-free examples from the same synthetic subject as Consumer 1.5.
// No network, model calls or edits to original photography.
const sharp = require('sharp')
const path = require('node:path')
const root = path.join(__dirname, '../public')
const source = name => sharp(path.join(root, 'assets/consumer15', name + '.webp'))
const tile = (name, width, height, fit = 'cover') => source(name).resize(width, height, { fit, background: 'white' }).png().toBuffer()

async function layout(name, width, height, pieces) {
  const layers = await Promise.all(pieces.map(async ([image, left, top]) => ({ input: await image, left, top })))
  await sharp({ create: { width, height, channels: 3, background: '#faf8f5' } })
    .composite(layers).webp({ quality: 86 }).toFile(path.join(root, 'blog-covers', name + '-c15.webp'))
}

async function run() {
  const { width, height } = await source('frames').metadata()
  // Upper left product in the four-frame catalog sheet matches the amber preview.
  const frame = source('frames').extract({ left: 0, top: 0, width: Math.floor(width / 2), height: Math.floor(height / 2) })
    .resize(400, 630, { fit: 'contain', background: 'white' }).png().toBuffer()
  await layout('prescription', 1440, 630, [[tile('self', 510, 630), 0, 0], [frame, 520, 0], [tile('amber', 510, 630), 930, 0]])
  await layout('face-frame', 1200, 630, [[tile('self', 596, 630), 0, 0], [tile('frames', 596, 630, 'contain'), 604, 0]])
  await layout('rim-detail', 1200, 630, [[tile('amber', 596, 630), 0, 0], [tile('wire', 596, 630), 604, 0]])
  await layout('four-styles', 1200, 960, ['amber', 'noir', 'rose', 'wire'].map((name, i) =>
    [tile(name, 596, 476), (i % 2) * 604, Math.floor(i / 2) * 484]))
}
run().catch(error => { console.error(error); process.exitCode = 1 })
