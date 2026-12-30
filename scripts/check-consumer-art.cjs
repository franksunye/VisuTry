// Run from the repository root. Optionally pass a directory of local browser receipts.
const fs = require('node:fs')
const path = require('node:path')
const retired =
  /(?:Sophia|Ethan)-try-on-\w+-screen|compare-slide-(?:woman|man)|face-analysis-(?:slide-report|landing-art)|style-explorer-(?:(?:female|male)-results|step-)|model-face-square-report|visutry-social\.jpg/i
const errors = []
function visit(root) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const file = path.join(root, entry.name)
    if (entry.name === '(business)' || entry.name === 'merchant') continue
    if (entry.isDirectory()) visit(file)
    else if (/\.(?:[jt]sx?|css|json)$/.test(file)) {
      const match = fs.readFileSync(file, 'utf8').match(retired)
      if (match) errors.push(file + ' references ' + match[0])
    }
  }
}
visit('src')
visit('messages')
const directory = process.argv[2]
if (directory) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'))
  for (const route of read('routes.json')) {
    for (const width of [430, 1440]) {
      const stem = route.slice(1).replaceAll('/', '_') + '-' + width
      if (!['.json', '.jpg'].every((ext) => fs.existsSync(path.join(directory, stem + ext)))) {
        errors.push(stem + ' missing receipt or screenshot')
        continue
      }
      const data = read(stem + '.json')
      if (data.status !== 200 || data.overflow || !data.title || data.cls > 0.1)
        errors.push(stem + ' review layout or response')
      if (data.url !== route || !data.h1) errors.push(stem + ' verify redirect, login or missing heading')
      if (data.images.some(([, width]) => !width)) errors.push(stem + ' image not decoded')
      if (retired.test(JSON.stringify(data))) errors.push(stem + ' retired artwork')
    }
  }
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else
  console.log('Consumer artwork checks passed' + (directory ? ' including browser receipts' : ' (source only)'))
