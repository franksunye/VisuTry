export function framePath(name: string) {
  return '/assets/glasses-presets/' + (name === 'Rowan' ? 'round' : 'rectangle') + '-classic.jpg'
}

export function cardText(name: string, occasion: string) {
  const shape = name === 'Rowan' ? 'round black frame with a soft lower curve' : 'black rectangular frame with a straight top edge'
  const use = occasion === 'work' ? 'work' : occasion === 'social' ? 'going out' : 'everyday wear'
  return '“I’d like to try a ' + shape + ' for ' + use + '.”'
}

// Export only the explicitly chosen demo look. Do not embed a private URL,
// session identifier, personal message or an unselected alternative.
export async function saveStyleCard(name: string, url: string, quote: string) {
  const portrait = new Image()
  const frame = new Image()
  portrait.src = url
  frame.src = framePath(name)
  await Promise.all([portrait.decode(), frame.decode(), document.fonts.ready])
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 1400
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error()
  const text = (value: string, size: number, x: number, y: number, color = '#102e5b') => {
    ctx.fillStyle = color
    ctx.font = '700 ' + size + 'px "Veyra DM", sans-serif'
    ctx.fillText(value, x, y)
  }
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 1200, 1400)
  text('veyra', 86, 64, 110, '#104aca')
  text('STYLE CARD', 38, 903, 103)
  ctx.fillStyle = '#eaf5ff'
  ctx.fillRect(0, 166, 1200, 750)
  ctx.drawImage(portrait, 0, 166, 600, 750)
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(frame, 650, 260, 500, 333)
  ctx.globalCompositeOperation = 'source-over'
  ctx.textAlign = 'center'
  text('VT ' + name, 68, 900, 672)
  text(name === 'Rowan' ? 'Black · Round' : 'Black · Rectangle', 42, 900, 742)
  ctx.textAlign = 'left'
  ctx.font = '700 52px "Veyra DM", sans-serif'
  let line = '', y = 1020
  for (const word of quote.split(' ')) {
    if (ctx.measureText(line + word).width > 1072) {
      text(line, 52, 64, y)
      y += 68
      line = ''
    }
    line += word + ' '
  }
  text(line, 52, 64, y)
  text('Demo reference only · Pre-made model preview · Not for sale', 34, 64, 1325, '#456383')
  const a = document.createElement('a')
  a.download = 'Veyra-' + name + '.png'
  a.href = canvas.toDataURL('image/png')
  a.click()
}
