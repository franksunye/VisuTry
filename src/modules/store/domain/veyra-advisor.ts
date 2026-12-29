/**
 * Local, bounded style advice for the two approved Veyra previews only.
 * Local and consented remote interpretations share the same decision rules.
 * Only enumerated signals reach product copy, never free-form model output.
 */
export type Brief = {
  occasion: 'work' | 'everyday' | 'social'
  impression: 'polished' | 'approachable' | 'expressive'
}

export type Frame = 'Rowan' | 'Lane'
type Choice = Brief['impression']
type Cue = Choice | Frame | Brief['occasion']
export type Advice = {
  pick: Frame
  brief: Brief
  reason: string
  clarification?: string
  explanation?: string
  memory: AdvisorMemory
  browse?: boolean
  openCatalog?: boolean
  blocked?: boolean
  needsModel?: boolean
  rowan: string
  lane: string
}

const setting = {
  work: {
    intro: 'For work',
    rowan: 'The curved rims soften a crisp shirt or blazer without losing definition.',
    lane: 'A straight brow line adds definition for a more formal look.',
  },
  everyday: {
    intro: 'For everyday wear',
    rowan: 'The rounded outline keeps a simple tee and jeans feeling relaxed.',
    lane: 'The rectangular shape adds structure to a casual outfit.',
  },
  social: {
    intro: 'For going out',
    rowan: 'The circular outline stands out against a simple evening outfit.',
    lane: 'Clean corners frame the eyes without competing with bold accessories.',
  },
}

const cues: [Cue, RegExp][] = [
  ['work', /\b(work(?:place)?|office|professional setting|clients?|meetings?|interviews?|zoom|presentations?|video calls?|business|corporate|boardroom)\b|上班|职场|工作|视频会议|开会|面试|商务|客户|办公室/g],
  ['everyday', /\b(everyday|every day|daily|errands|weekends?|school|campus|all day|day.to.day)\b|平时|日常|每天|上学|通勤|周末/g],
  ['social', /\b(going out|dinners?|dates?|part(?:y|ies)|weddings?|events?|night out|evening|social|nights out|date night)\b|聚会|晚宴|晚餐|晚饭|约会|派对|婚礼|出门|社交/g],
  ['polished', /\b(polished|professional|sharp(?:er)?|tailored|formal|structured|serious|angular|crisp(?:er)?|clean lines?|defined|definition|sleek|authoritative|businesslike|smart(?:er)?|refined|strict|confident|stern|harsh|severe|powerful)\b|利落|干练|正式|专业|严肃|硬朗|精干|锐利|犀利|干净|有棱角|凌厉|精神|稳重/g],
  ['approachable', /\b(approachable|friendly|friendlier|warm(?:er)?|soft(?:er|en)?|relaxed|casual|gentle(?:r)?|inviting|kind(?:er)?|easygoing|easy.going|welcoming|laid.back)\b|温和|柔和|亲切|亲和|温柔|友善|友好|随和|轻松|休闲|自然|平易近人/g],
  ['expressive', /\b(expressive|bold(?:er)?|playful|stand out|statement|creative|distinctive|artistic|fun|quirky|unique|vintage|retro|edgy)\b|个性|醒目|吸睛|特别|与众不同|大胆|复古|艺术|有趣/g],
  ['Rowan', /\b(rowan|round(?:er|ed)?|circle|circular|curves?|curved)\b|圆形|圆框|圆润|圆一点|圆点|圆的|圆镜/g],
  ['Lane', /\b(lane|rectang(?:le|ular)s?|square|boxy|straight|corners?)\b|长方|方形|方框|方一点|方点|方的|方镜|直线/g],
]

// Handle explicit exclusions before ranking. A rejection of a shape is not
// an instruction to change the occasion, and rejecting a setting isn't a
// request to guess one of the other two.
const rejection = /\b(not|no|never|without|less|avoid|hate|dislike|too|instead of|rather than|except|anything but|don'?t|doesn'?t|isn'?t|aren'?t)\b|不|别|排除|拒绝|讨厌|太|不要/
const sharpOrSoft = 'Would you prefer softer round rims or a sharper rectangular outline?'

/**
 * Sparse bilingual nearest-neighbour model for indirect descriptions. Fit
 * once from authored examples, not customer messages. Character n-grams let
 * related word forms and Chinese phrases share evidence without a tokenizer.
 * A negated concept has a separate feature space. Unseen and near-tied
 * descriptions abstain instead of giving a spurious "best match".
 */
function features(sentence: string) {
  const vector = new Set<string>()
  let negative = false
  for (let word of sentence.toLowerCase().match(/[a-z']+|[\u3400-\u9fff]+|[,.;!?]/g) || []) {
    if (/^(but|and|because|as|for|so|[,.;!?])$/.test(word)) negative = false
    if (/^(not|never|\w+n't|less|avoid|without|no|too)$/.test(word)) {
      negative = true
      continue
    }
    const chinese = /[\u3400-\u9fff]/.test(word)
    if (chinese) {
      negative = /不|别|太|不要/.test(word)
      word = word.replace(/希望|想要|显得|看起来|需要|不要|想|去|要|不|别|太|的|我|一点|一些/g, '')
    } else if (word.length < 3 || /^(look|looks|looking|seem|feel|want|like|need|the|and|with|but|that|for|something|more|very|wear|frame|frames|glasses|pair|people|would|some|get|you)$/.test(word)) continue
    const polarity = negative ? '-' : '+'
    const size = chinese ? 2 : 3
    for (let i = 0; i <= word.length - size; i++) vector.add(polarity + word.slice(i, i + size))
  }
  return vector
}

function train<T extends keyof Brief>(examples: Record<Brief[T], string[]>) {
  const rows = (Object.keys(examples) as Brief[T][]).flatMap(label =>
    examples[label].map(sample => ({ label, vector: features(sample) })))
  const frequency = new Map<string, number>()
  for (const { vector } of rows) vector.forEach(f => frequency.set(f, (frequency.get(f) || 0) + 1))
  const weight = (f: string) => Math.log(1 + rows.length / (1 + (frequency.get(f) || 0)))
  const norm = (v: Set<string>) => Math.sqrt(Array.from(v).reduce((sum, f) => sum + weight(f), 0))
  const corpus = rows.map(row => ({ ...row, length: norm(row.vector) }))
  return (query: Set<string>): Brief[T] | undefined => {
    const length = norm(query)
    if (!length) return undefined
    const scores = new Map<Brief[T], number>()
    for (const row of corpus) {
      let common = 0
      let count = 0
      row.vector.forEach(f => {
        if (query.has(f)) { common += weight(f); count++ }
      })
      if (count < 2 || (count === 2 && !/[\u3400-\u9fff]/.test(Array.from(row.vector)[0]))) continue
      const similarity = common / (length * row.length)
      scores.set(row.label, Math.max(scores.get(row.label) || 0, similarity))
    }
    const [best, runner] = Array.from(scores.entries()).sort((a, b) => b[1] - a[1])
    if (!best || best[1] < 0.31 || best[1] - (runner?.[1] || 0) < 0.09) return undefined
    return best[0]
  }
}

const inferOccasion = train<'occasion'>({
  work: ['teacher talking to parents', 'teaching a class', 'leading a team', 'pitching to investors',
    'speaking to my boss', 'giving a talk', '做汇报', '老师见家长', '给学生上课', '讲项目方案', '见领导'],
  everyday: ['shopping for groceries', 'school runs', 'reading at home', 'walking my dog',
    'running around town', '遛狗买菜', '接孩子放学', '在家看书', '出门买菜'],
  social: ['seeing friends', 'drinks with friends', 'birthday celebration', 'going to a concert',
    'brunch with family', '朋友聚餐', '参加婚宴', '和闺蜜吃饭', '看演唱会'],
})
const inferImpression = train<'impression'>({
  approachable: ['put people at ease', 'easy to talk to', 'not intimidating', 'not distant', 'down to earth',
    'welcoming smile', 'open and reassuring', '不显凶', '没有距离感', '容易接近', '好相处', '和蔼可亲', '让人放松'],
  polished: ['command the room', 'take me seriously', 'in charge', 'put together', 'executive presence',
    'leadership and authority', 'intimidating', '显得有气场', '镇得住场', '有威信', '精明能干', '有说服力'],
  expressive: ['turn heads', 'make an impression', 'get noticed', 'draw attention', 'conversation starter',
    'make a splash', 'eye catching', '引人注意', '回头率高', '与众不同', '让人记住我', '时髦抢眼'],
})

export type AdvisorMemory = {
  /** First visible card in this view. Ordinal references follow layout, not rank. */
  first?: Frame
  excluded?: Frame[]
  pending?: Brief & { shape: Frame }
}

const actions = [
  'refine', 'explain', 'fit', 'price', 'unavailable', 'browse', 'neither',
  'clarify', 'prioritize_shape', 'prioritize_impression',
] as const
export type AdvisorIntent = Partial<Brief> & {
  action: typeof actions[number]
  shape?: Frame
  excluded?: Frame[]
}
const isFrame = (v: unknown): v is Frame => v === 'Rowan' || v === 'Lane'
const opposite = (f: Frame): Frame => f === 'Rowan' ? 'Lane' : 'Rowan'
const pickFor = (style: Choice): Frame => style === 'polished' ? 'Lane' : 'Rowan'
const styleFor = (f: Frame): Choice => f === 'Rowan' ? 'approachable' : 'polished'

/** Reject the whole suggestion rather than silently dropping unknown claims. */
export function parseAdvisorIntent(value: unknown): AdvisorIntent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const fields = Object.keys(value)
  if (!fields.includes('action') || fields.some(k => !['action', 'occasion', 'impression', 'shape', 'excluded'].includes(k))) return null
  const { action, occasion, impression, shape, excluded } = value as AdvisorIntent
  if (!actions.includes(action) ||
    (occasion !== undefined && !['work', 'everyday', 'social'].includes(occasion)) ||
    (impression !== undefined && !['polished', 'approachable', 'expressive'].includes(impression)) ||
    (shape !== undefined && !isFrame(shape)) ||
    (excluded !== undefined && (!Array.isArray(excluded) || excluded.length > 2 ||
      !excluded.every(isFrame) || new Set(excluded).size !== excluded.length || (shape && excluded.includes(shape))))) return null
  if (action === 'refine' && !occasion && !impression && !shape && !excluded?.length) return null
  return { action, ...(occasion && { occasion }), ...(impression && { impression }),
    ...(shape && { shape }), ...(excluded?.length && { excluded: [...excluded] }) }
}

function describe(brief: Brief, pick: Frame, memory: AdvisorMemory): Advice {
  const { intro, rowan, lane } = setting[brief.occasion]
  const contrast = pick === 'Lane'
    ? 'Lane’s straight brow line draws attention to the eyes for a polished look. Rowan’s curved rims feel more relaxed.'
    : brief.impression === 'expressive'
      ? 'Rowan’s round black rims make a bold focal point. Lane’s straight edges give a more restrained look.'
      : 'Rowan’s curved rims soften the outline around the eyes for an approachable look. Lane looks more formal.'
  return { brief, pick, reason: intro + ', ' + contrast, rowan, lane, memory }
}

// Questions about a fact outside these two previews cannot be treated as a vote for the named frame.
function constraint(text: string) {
  if (/\b(price|costs?|cheaper|cheap|expensive|afford|budget|buy|stock|discount|how much|purchase|sale|available|dollars?|euros?|pounds?|usd|eur|gbp)\b|[$£¥€]|钱|价格|价位|购买|预算|便宜|库存|\d\s*(?:块|元)/.test(text)) return 'price'
  if (/\b(fit\w*|width|sizes?|narrow|wide|wider|nose|bridge|comfort\w*|prescription|weigh\w*|lightweight|lighter|heavy|mm|face|pd|slip\w*|slid\w*|stay put|pinch\w*|temples?|material|allerg\w*)\b|\d\s*mm|鼻|尺寸|大小|脸型|脸宽|度数|重量|多重|重吗|轻一点|舒适|舒服|材质|过敏|宽度|合脸|圆脸|方脸|镜腿|夹头|下滑|往下掉|压耳/.test(text)) return 'fit'
  if (/\b(amber|navy|burgundy|gold|silver|tortoise\w*|white|red|blue|pink|purple|green|brown|translucent|transparent|clear|too dark|oval|aviator|cat.eye|rimless|metal|titanium|sunglasses|other colou?rs?)\b|\b(?:no|avoid|not|hate|don't want|don't like|no more) black\b|[金银白红蓝绿棕粉紫茶灰](?:色|框)|透明|无框|猫眼|椭圆|太阳镜|(?:不想要|不要|不喜欢|不戴|别选)黑|太暗|换个颜色/.test(text)) return 'unavailable'
  if (/\bneither\b|don't (?:want|like) either|都不要|都不想要|都不喜欢|都不合适/.test(text)) return 'neither'
  if (/\b(?:browse|see|show|view|open)\b.*\b(?:collection|catalog\w*|more (?:options|frames)|other frames|all (?:ten|10)(?: frames)?|all frames)\b|看看别的|看看其他|全部镜框|浏览商品/.test(text)) return 'browse'
  return null
}

function normalize(input: string, first: Frame) {
  return input.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\b\w+ (?=(?:shirts?|suits?|blazers?|sweaters?|dresses|dress|outfits?)\b)/g, word =>
      /^(?:blue|white|red|green|pink|purple|brown|navy|grey|gray|gold|silver|amber|burgundy) $/.test(word) ? '' : word)
    .replace(/[金银白红蓝绿棕粉紫茶灰]色?(?=衬衫|西装|裙子|衣服)/g, '')
    .replace(/\bnot only\b|不仅|不但/g, '')
    .replace(/\bnot too\b|\bnot so\b|不要太|不太|别太/g, ' not ')
    .replace(/\bprefer (.+?) (?:to|over) /g, 'prefer $1 rather than ')
    // Comparison targets are references, not requested shapes.
    .replace(/\bthan (?:the )?(?:lane|rowan|rectangle|rectangular frame|round frame|square frame)\b|比(?:起)?(?:lane|rowan)/g, '')
    .replace(/\b(?:first|left) (?:one|frame|pair)\b|第一(?:个|款|副)|左边/g, ' ' + first.toLowerCase() + ' ')
    .replace(/\b(?:second|right) (?:one|frame|pair)\b|第二(?:个|款|副)|右边/g, ' ' + opposite(first).toLowerCase() + ' ')
    .replace(/\b(the other|different) (?:one|frame|pair)\b/g, 'the other')
    .replace(/\bcreative office\b/g, 'office')
    .replace(/\b([a-z]+) (?:looks|feels|is) too\b/g, '$1 too')
    .replace(/\b(rowan|lane) too\b/g, 'too')
    .replace(/(?:rowan|lane|圆框|方框)(?:有点)?太/g, '太')
    .replace(/太([圆方])(?=了|啦|，|。|$)/g, '太$1框')
}

function readCues(text: string) {
  const wantsChange = /\b(different|change|switch|swap|opposite)\b|换|改变|不一样/.test(text)
  // Distinguish what the shopper already owns from the request.
  const request = text
    .replace(/\b(?:my (?:current|old)|(?:already|usually|currently) (?:wear|have|own)(?: a pair of)?) (round|square|rectangular)\b/g, wantsChange ? 'avoid $1' : '')
    .replace(/(?:已经有|已有|平时戴|现在戴)(?:一副)?(圆框|方框|圆形|方形)/g, wantsChange ? '不要$1' : '')
  const hits = cues.flatMap(([cue, pattern]) => Array.from(request.matchAll(pattern),
    match => ({ cue, index: match.index, end: match.index + match[0].length })))
    .sort((a, b) => a.index - b.index)
  const settings = new Set<Brief['occasion']>()
  const styles = new Set<Choice>()
  const avoided = new Set<Choice>()
  const excluded = new Set<Frame>()
  const shapes = new Set<Frame>()
  let declinedSetting = false
  let last = 0
  for (const { cue, index, end } of hits) {
    if (index < last) continue
    const prefix = request.slice(last, index).replace('anything but', 'except')
      .split(/[,;.!?，。；！、？]|\b(?:but|actually|and|instead i)\b|但是|但|还是|改成|换成/).pop() || ''
    const negated = rejection.test(prefix) ||
      /^(?:\s+(?:is|feels|looks)?\s*(?:too much|isn't for me|doesn't work for me)|(?:也|都)?(?:不喜欢|不好看|不要|不想要|不考虑|不行))/.test(request.slice(end))
    last = end
    if (cue === 'work' || cue === 'everyday' || cue === 'social') {
      if (negated) declinedSetting = true
      else settings.add(cue)
    } else if (isFrame(cue)) {
      if (negated || (excluded.size && /^\s*(or|nor|或者|和)\s*$/.test(prefix))) excluded.add(cue)
      else shapes.add(cue)
    } else if (!negated) styles.add(cue)
    else avoided.add(cue)
  }
  return { settings, styles, avoided, excluded, shapes, declinedSetting }
}

const neither = 'Neither of these two? Browse all ten sample frames or reset your exclusions to reconsider them.'
const unknownRequest = 'Try describing your occasion or style. For example, “softer for work” or “more polished for dinner”.'
const priority = 'Rowan gives the softer look and Lane the sharper one. Should I prioritize the frame shape or the impression you want?'

/** A clarification never commits a new pick. Only the short, structured memory is carried to the next turn. */
export function advise(brief: Brief, text = '', previous?: Frame, memory: AdvisorMemory = {}, intent?: unknown): Advice {
  const current = previous ?? pickFor(brief.impression)
  const kept = describe(brief, current, memory)
  const input = text.trim()
  const conflict = 'That frame is on your excluded list. Reset your exclusions to reconsider it, or browse the collection.'
  if (!input) {
    return memory.excluded?.includes(current)
      ? { ...kept, clarification: memory.excluded.length === 2 ? neither : conflict, blocked: true, browse: true }
      : kept
  }
  if (input.length > 400) return { ...kept, clarification: 'Could you sum that up in a short sentence about when you wear them and the look you want?' }
  const normalized = normalize(input, memory.first ?? 'Rowan')
  const model = parseAdvisorIntent(intent)
  const action = constraint(normalized) ?? model?.action
  const block = (clarification: string, browse = false): Advice => ({ ...kept, clarification, blocked: true, browse })
  if (action === 'price') return block('These are demo frames only. There are no prices or stock details. Which shape would you like to compare?')
  if (action === 'fit') return block('These model previews show style only. An optician can check the frame and fit in person. Which outline do you prefer?')
  if (action === 'unavailable') return block('Only black Rowan and Lane have prepared previews. You can browse all ten sample frames.', true)
  if (action === 'browse') return { ...block('You can browse all ten sample frames and return to your comparison.', true), openCatalog: true }
  if (action === 'neither' || memory.excluded?.length === 2) {
    return { ...block(neither, true), memory: { ...memory, excluded: ['Rowan', 'Lane'] } }
  }
  const question = /\b(?:why|what makes|what.s the difference|how (?:do|would|is|does)|explain|compare|which (?:one|frame|pair))\b|为什么|为何|区别|对比|怎么选|有何不同|哪款更|哪副更/i.test(normalized)
  if (question) {
    if (memory.excluded?.includes(current)) return block(conflict, true)
    // Answer the comparison on the shopper's criterion without changing their pick.
    if (/\bwhich (?:one|frame|pair)\b|哪款更|哪副更/.test(normalized)) {
      const { styles, avoided } = readCues(normalized)
      if (styles.size === 1 && !avoided.size) {
        const impression = Array.from(styles)[0]
        const best = pickFor(impression)
        const comparison = describe({ ...brief, impression }, best, memory)
        const caveat = memory.excluded?.includes(best) ? ' You ruled that one out, so I’ve kept your pick.' : ''
        return { ...kept, explanation: comparison.reason + caveat }
      }
    }
    return { ...kept, explanation: 'I’d choose ' + current + '. ' + kept.reason }
  }

  const { settings, styles, avoided, excluded, shapes, declinedSetting } = readCues(normalized)
  const exclusions = new Set([...(memory.excluded ?? []), ...Array.from(excluded), ...(model?.excluded ?? [])])
  const nextMemory: AdvisorMemory = exclusions.size ? { ...memory, excluded: Array.from(exclusions) } : memory
  const clarify = (clarification: string, needsModel = false): Advice =>
    ({ ...kept, memory: nextMemory, clarification, needsModel: !model && needsModel })
  const blocked = () => ({ ...block(exclusions.size === 2 ? neither : conflict, true), memory: nextMemory })
  if (exclusions.size === 2) return blocked()
  if (action === 'explain' && !excluded.size) {
    if (exclusions.has(current)) return blocked()
    return { ...kept, explanation: 'I’d choose ' + current + '. ' + kept.reason }
  }
  if (settings.size > 1 || (declinedSetting && !settings.size)) {
    return clarify('Where will you wear them most often — work, everyday errands or going out?')
  }
  if (shapes.size > 1 || Array.from(shapes).some(f => excluded.has(f))) return clarify(sharpOrSoft)
  const pending = memory.pending
  const byShape = pending && (action === 'prioritize_shape' || /\b(?:shape|outline|frame shape)\b|框型|框形|形状/.test(normalized))
  const byStyle = pending && (action === 'prioritize_impression' || /\b(?:impression|mood|vibe)\b|印象|气质/.test(normalized))
  const done = (occasion: Brief['occasion'], impression: Choice, needsModel = false) => {
    const pick = pickFor(impression)
    if (exclusions.has(pick)) return blocked()
    const resolved = { ...nextMemory }
    delete resolved.pending
    return { ...describe({ occasion, impression }, pick, resolved), needsModel: !model && needsModel }
  }
  if (pending && byShape !== byStyle) {
    return done(pending.occasion, byShape ? styleFor(pending.shape) : pending.impression)
  }
  const other = /\b(the other|another one|switch|swap|different one|opposite)\b|另一|换一副|换一个|换一款/.test(normalized)
  const query = features(normalized)
  const inferredSetting = !settings.size && !shapes.size && !pending ? inferOccasion(query) : undefined
  const occasion = Array.from(settings)[0] ?? model?.occasion ?? inferredSetting ?? pending?.occasion ?? brief.occasion
  const explicitShape = Array.from(shapes)[0] as Frame | undefined
  let shape = explicitShape ?? model?.shape
  let style = Array.from(styles)[0] as Choice | undefined
  if (!shape && exclusions.size && (excluded.size || model?.excluded?.length)) {
    shape = exclusions.has('Rowan') ? 'Lane' : 'Rowan'
  }
  if (!shape && !style && other) shape = opposite(current)
  if (!shape && styles.has('polished') && avoided.has('polished')) {
    // Professional without the severity of a straight brow.
    return done(occasion, 'approachable')
  }
  if ((styles.size > 1 && !shape && styles.has('polished')) || avoided.size > 1) return clarify(sharpOrSoft)
  if (!style && avoided.size) style = avoided.has('polished') ? 'approachable' : 'polished'
  if (!style) style = model?.impression
  if (shape && exclusions.has(shape)) return blocked()
  if (shape && style && pickFor(style) !== shape) {
    return { ...clarify(priority), memory: { ...nextMemory, pending: { occasion, impression: style, shape } } }
  }
  // For longer natural descriptions a remote interpretation can supply an
  // implied goal even when the shopper has already named an occasion.
  const complex = !pending && !excluded.size && !other && (input.length >= 24 || /[\u3400-\u9fff]{8}/.test(input))
  if (action === 'clarify' && !excluded.size) return clarify(unknownRequest)
  if (shape) return done(occasion, style ?? styleFor(shape), complex)
  if (style) return done(occasion, style, complex)
  const inferred = inferImpression(query)
  if (inferred) return done(occasion, inferred, true)
  if (settings.size || inferredSetting || model?.occasion) return done(occasion, brief.impression, true)
  if (/\b(keep|same)\b|不变/.test(normalized)) return done(occasion, brief.impression)
  return clarify(unknownRequest, true)
}
