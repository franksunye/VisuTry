// Offline editorial masters for the Consumer 1.5 search guides.
// Run from the repository root after installing Playwright Chromium.
// No inference, external requests, or customer data. The recorded detector
// capture is deliberately separate from the illustrative measurements.
const { chromium } = require('playwright')
const sharp = require('sharp')
const fs = require('node:fs')
const path = require('node:path')
const registry = fs.readFileSync('src/config/visual-seo-assets.ts', 'utf8')
const data = (file, type) => 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64')
const brand = (name, ext = 'webp') =>
  data('public/assets/consumer15/' + name + '.' + ext, ext === 'webp' ? 'image/webp' : 'font/woff2')
const style = `<style>
@font-face{font-family:dm;src:url(${brand('dm', 'woff2')});font-weight:100 1000}
@font-face{font-family:ser;src:url(${brand('ser', 'woff2')});font-style:italic}
*{box-sizing:border-box}
body{margin:0;font:600 38px dm;color:#091e3e;letter-spacing:-.035em;background:#edf3ff}
main{height:100vh;display:flex;flex-direction:column;padding:5.4% 5% 5%;gap:48px}
header{font-size:29px;letter-spacing:.115em;text-transform:uppercase;color:#154fe4;display:flex;justify-content:space-between}
h1{font:680 84px/1.04 dm;letter-spacing:-.061em;margin:0;text-wrap:balance}
i{font:italic 1.09em/1 ser;color:#154fe4;letter-spacing:-.035em}
.row{display:flex;gap:18px;align-items:center;flex:1;min-height:0}
figure{position:relative;flex:1;margin:0;text-align:center}
img{display:block;width:100%;border-radius:34px}
figure img{aspect-ratio:1;object-fit:cover}
figure img.frames{object-fit:contain;background:white}
.row:has(figure:nth-child(3)) figure img{aspect-ratio:.84}
.row:has(figure:nth-child(4)) figure img{aspect-ratio:.66}
main:has(figure:nth-child(3)) h1{font-size:94px}
figcaption{margin-top:21px;font-size:37px}
.pick{outline:9px solid #154fe4;outline-offset:4px}
.strip{display:flex;flex-direction:column;justify-content:center;gap:30px;flex:1}
.strip div{display:flex;align-items:center;gap:32px;padding-top:24px;border-top:2px solid #c3cfe5}
.strip img{width:190px;height:135px;object-fit:contain;background:white;border-radius:20px}
.split{display:grid;grid-template-columns:1fr 1.05fr;padding:0;gap:0}
.split section{padding:9% 7%;display:flex;flex-direction:column;justify-content:center;gap:55px}
.split h1{font-size:90px}
.portrait{position:relative;background:#b6a494;overflow:hidden}
.portrait>img{width:100%;height:100%;object-fit:cover;border-radius:0}
.portrait svg{position:absolute;height:100%;aspect-ratio:1;left:50%;transform:translateX(-50%);top:0}
ul{margin:0;padding:0;list-style:none}
li{font-size:40px;padding:21px 0;border-top:2px solid #c3cfe5;display:flex;align-items:center;gap:30px}
b{color:#154fe4;font-size:32px}
.ink{color:white;background:#091e3e}
.ink i,.ink header{color:#a7caff}
.cream{background:#faf1e6}
</style>`
const photo = (name) => '<img src="' + brand(name) + '">'
const pair = (title, labels, theme = '', tag = 'Frame study', pick = -1) =>
  '<main class="' +
  theme +
  '"><header>VisuTry<span>' +
  tag +
  '</span></header><h1>' +
  title +
  '</h1><div class="row">' +
  labels
    .map(
      ([name, label], i) =>
        '<figure><img class="' +
        (name === 'frames' ? 'frames' : pick === i ? 'pick' : '') +
        '" src="' +
        brand(name) +
        '"><figcaption>' +
        label +
        '</figcaption></figure>',
    )
    .join('') +
  '</div></main>'
const measure = `<svg viewBox="0 0 1000 1000" fill="none" stroke="white" stroke-width="4">
<path d="M331 318H678M293 493L735 476M326 673L714 656M502 192L522 781" stroke-dasharray="9 6"/>
${[
  [331, 318],
  [678, 318],
  [293, 493],
  [735, 476],
  [326, 673],
  [714, 656],
  [502, 192],
  [522, 781],
]
  .map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="10" fill="#154fe4"/>')
  .join('')}
</svg>`
const profile = (title, rows, overlay = measure, theme = '') =>
  '<main class="split ' +
  theme +
  '"><section><header>VisuTry</header><h1>' +
  title +
  '</h1><ul>' +
  rows.map((label, i) => '<li><b>0' + (i + 1) + '</b>' + label + '</li>').join('') +
  '</ul></section><div class="portrait">' +
  photo('self') +
  overlay +
  '</div></main>'
const oval = () =>
  '<main class="split cream"><div class="portrait"><img src="' +
  data('docs/assets/local-demo/visutry-demo-shopper-v1.png', 'image/png') +
  '"></div><section><header>VisuTry</header><h1>Frames for an <i>oval face.</i></h1><div class="strip">' +
  ['cat-eye', 'aviator', 'rectangle']
    .map(
      (n, i) =>
        '<div><img src="' +
        data('public/assets/glasses-presets/' + n + '-classic.jpg', 'image/jpeg') +
        '">' +
        ['Cat-eye', 'Aviator', 'Rectangle'][i] +
        '</div>',
    )
    .join('') +
  '</div></section></main>'
const original = ['self', 'Original'],
  square = ['amber', 'Soft square'],
  round = ['noir', 'Round'],
  lifted = ['rose', 'Cat-eye'],
  metal = ['wire', 'Fine metal']
const boards = {
  1: profile('What the <i>detector</i> sees.', [
    'Forehead width',
    'Cheekbone span',
    'Jaw width',
    'Face length',
  ]),
  4: profile(
    'Find your <i>face shape.</i>',
    ['Check the length', 'Compare widths', 'Trace the jaw'],
    '<svg viewBox="0 0 1000 1000"><path d="M502,192L564,191 620,197 668,212 703,240 728,278 744,323 754,379 757,432 756,487 749,546 735,608 714,656 687,691 654,723 626,745 598,763 564,777 522,781 480,780 446,769 416,754 388,735 353,706 326,673 302,626 285,565 273,506 267,451 265,398 272,342 285,295 307,254 340,224 385,206 440,196 502,192" fill="none" stroke="white" stroke-width="5" stroke-dasharray="12 10"/></svg>',
    'cream',
  ),
  6: pair(
    'A round face. <i>Two directions.</i>',
    [
      ['self', 'Round face'],
      ['amber', 'Definition'],
      ['noir', 'Soft curves'],
    ],
    '',
    'Example result',
  ),
  7: oval(),
  8: pair('One face. <i>Two outlines.</i>', [square, round], 'cream'),
  9: pair(
    'Find glasses <i>for your face.</i>',
    [
      ['self', '01 Check'],
      ['frames', '02 Explore'],
      ['rose', '03 Try on'],
      ['amber', '04 Compare'],
    ],
    '',
    'The process',
  ),
  10: pair(
    'Find glasses <i>for my face.</i>',
    [
      ['wire', 'Everyday'],
      ['rose', 'Lift'],
      ['amber', 'Structure'],
    ],
    'cream',
    'Style guide',
  ),
  11: pair('The <i>shape</i> edit.', [square, round, lifted, metal], 'ink'),
  12: pair('Try before <i>choosing.</i>', [
    ['frames', 'Shortlist'],
    ['noir', 'Try on'],
    ['rose', 'Compare'],
  ]),
  13: pair('Virtual glasses <i>try-on.</i>', [original, ['amber', 'With glasses']], '', 'Before &amp; after'),
  14: pair('A change of <i>frame.</i>', [square, lifted, metal], 'cream'),
  15: pair(
    'How <i>try-on</i> works.',
    [
      ['self', '01 Photo'],
      ['frames', '02 Choose'],
      ['rose', '03 Preview'],
    ],
    'ink',
    'The process',
  ),
  16: pair(
    'Try glasses <i>on your photo.</i>',
    [original, ['noir', 'Round frames']],
    'cream',
    'Virtual try-on',
  ),
  17: pair('Same photo. <i>Four looks.</i>', [metal, lifted, square, round]),
  18: pair(
    'Lift or <i>structure?</i>',
    [
      ['rose', 'More lift'],
      ['amber', 'More structure'],
    ],
    'ink',
  ),
  19: pair('Compare <i>four frames.</i>', [square, lifted, round, metal], '', 'Side by side'),
  20: pair(
    'The <i>final two.</i>',
    [
      ['noir', 'Defined rim'],
      ['wire', 'Subtle rim'],
    ],
    'cream',
  ),
  21: pair('For a <i>lighter</i> look.', [square, metal, round], '', 'Example shortlist', 1),
  22: profile('Face <i>analysis.</i>', ['Balanced length', 'Wide face', 'Moderate jaw taper'], '', 'cream'),
  23: pair(
    'AI Glasses <i>Advisor.</i>',
    [
      ['rose', 'Lift'],
      ['amber', 'Structure'],
      ['wire', 'Balance'],
    ],
    '',
    'Frame directions',
  ),
  24: pair(
    'From <i>analysis</i> to try-on.',
    [
      ['self', '01 Analyze'],
      ['frames', '02 Explore'],
      ['noir', '03 Try on'],
      ['wire', '04 Compare'],
    ],
    'ink',
    'The process',
  ),
}
async function render() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  try {
    const page = await browser.newPage({ viewport: { width: 1448, height: 1086 } })
    await page.route('**/*', (route) => route.abort())
    async function capture(html) {
      await page.setContent(style + html)
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((img) => img.decode()))
      })
      if (
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth > innerWidth ||
            document.documentElement.scrollHeight > innerHeight,
        )
      )
        throw Error('Overflow in ' + html.slice(0, 100))
      return page.screenshot()
    }
    for (const [id, html] of Object.entries({ ...boards, 3: null })) {
      const asset = registry.split("id: 'VSEO-" + id.padStart(3, '0') + "'")[1].split('\n  },')[0]
      const target = 'public' + asset.match(/publicPath: '([^']+)'/)[1]
      const input = html ? await capture(html) : asset.match(/sourcePath: '([^']+)'/)[1]
      fs.mkdirSync(path.dirname(target), { recursive: true })
      await sharp(input).webp({ quality: 84, effort: 5 }).toFile(target)
    }
    await sharp('assets/visual-seo/B01/source/VSEO-003__detector-mobile-20261230.png')
      .webp({ quality: 84, effort: 5 })
      .toFile('public/images/seo/core/detector-mobile-20261230.webp')
    await page.setViewportSize({ width: 1200, height: 630 })
    const card = await capture(
      '<div style="display:grid;grid-template-columns:1fr 1fr;height:100vh;background:white"><div style="display:flex;justify-content:center;align-items:center;font-size:138px;font-weight:760;letter-spacing:-.08em">Visu<i>Try</i></div><div class="portrait">' +
        photo('hero') +
        '</div></div>',
    )
    await sharp(card).jpeg({ quality: 90 }).toFile('public/blog-covers/visutry-consumer15.jpg')
  } finally {
    await browser.close()
  }
}
render().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
