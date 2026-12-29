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
  ['approachable', /\b(approachable|friendly|friendlier|at ease|warm(?:er)?|soft(?:er|en)?|relaxed|casual|gentle(?:r)?|inviting|kind(?:er)?|easygoing|easy.going|welcoming|laid.back)\b|温和|柔和|亲切|亲和|温柔|友善|友好|随和|轻松|休闲|自然|平易近人/g],
  ['expressive', /\b(expressive|bold(?:er)?|playful|stand out|statement|creative|distinctive|artistic|fun|quirky|unique|vintage|retro|edgy)\b|个性|醒目|吸睛|特别|与众不同|大胆|复古|艺术(?!展|馆|节)|有趣/g],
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
    'welcoming smile', 'open and reassuring', '不显凶', '没有距离感', '容易接近', '好接近', '好相处', '和蔼可亲', '让人放松'],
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

// The model cannot select a SKU, exclude a frame, navigate, or settle a
// conflict on the shopper's behalf. An occasion alone cannot change a pick.
export type AdvisorIntent =
  | { action: 'refine'; impression: Choice; occasion?: Brief['occasion'] }
  | { action: 'clarify' }
const isFrame = (v: unknown): v is Frame => v === 'Rowan' || v === 'Lane'
const opposite = (f: Frame): Frame => f === 'Rowan' ? 'Lane' : 'Rowan'
const pickFor = (style: Choice): Frame => style === 'polished' ? 'Lane' : 'Rowan'
const styleFor = (f: Frame): Choice => f === 'Rowan' ? 'approachable' : 'polished'

/** Reject the whole suggestion rather than silently dropping unknown claims. */
export function parseAdvisorIntent(value: unknown): AdvisorIntent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const fields = Object.keys(value)
  if (!fields.includes('action')) return null
  const proposal = value as Partial<Record<'action' | 'impression' | 'occasion', unknown>>
  if (proposal.action === 'clarify') return fields.length === 1 ? { action: 'clarify' } : null
  if (proposal.action !== 'refine' || !fields.includes('impression') ||
    fields.some(k => !['action', 'occasion', 'impression'].includes(k))) return null
  const { impression, occasion } = proposal
  if (impression !== 'polished' && impression !== 'approachable' && impression !== 'expressive') return null
  if (!fields.includes('occasion')) return { action: 'refine', impression }
  if (occasion !== 'work' && occasion !== 'everyday' && occasion !== 'social') return null
  return { action: 'refine', impression, occasion }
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
  if (/\b(fit\w*|width|sizes?|narrow|wide|wider|nose|bridge|discomfort|comfort\w*|prescriptions?|progressive|bifocal|lenses|lens|astigmatism|vision|eyesight|eye strain|eye disease|glaucoma|cataracts?|migraine|headache|strength|diopters?|hurt\w*|pain\w*|pressure|tight\w*|weigh\w*|lightweight|lighter|heavy|mm|face|pd|slip\w*|slid\w*|stay put|pinch\w*|temples?|material|allerg\w*)\b|\d\s*mm|鼻|尺寸|大小|脸型|脸宽|度数|重量|多重|重吗|轻一点|舒适|舒服|材质|过敏|宽度|合脸|圆脸|方脸|镜腿|夹头|太阳穴|压迫|疼|难受|渐进|镜片|近视|远视|散光|视力|青光眼|白内障|眼睛|下滑|往下掉|压耳/.test(text)) return 'fit'
  if (/\b(amber|navy|burgundy|gold|silver|tortoise\w*|white|red|blue|pink|purple|green|brown|translucent|transparent|clear|too dark|oval|aviator|cat.eye|rimless|metal|titanium|sunglasses|(?:other|different|another) colou?rs?)\b|\b(?:no|avoid|not|hate|don't want|don't like|no more) black\b|[金银白红蓝绿棕粉紫茶灰](?:色|框)|透明|无框|猫眼|椭圆|太阳镜|(?:不想要|不要|不喜欢|不戴|别选)黑|太暗|换个颜色/.test(text)) return 'unavailable'
  if (/\bneither\b|don't (?:want|like) either|\bboth\b.*\b(?:wrong|bad|awful|don't work)\b|都不要|都不想要|都不喜欢|都不合适/.test(text)) return 'neither'
  if (/\b(?:browse|see|show|view|open)\b.*\b(?:collection|catalog\w*|more (?:options|frames)|other frames|all (?:ten|10)(?: frames)?|all frames|(?:ten|10) frames)\b|看看别的|看看其他|全部镜框|浏览商品/.test(text)) return 'browse'
  return null
}

function normalize(input: string, first: Frame) {
  return input.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\b\w+ (?=(?:shirts?|suits?|blazers?|sweaters?|dresses|dress|outfits?)\b)/g, word =>
      /^(?:blue|white|red|green|pink|purple|brown|navy|grey|gray|gold|silver|amber|burgundy) $/.test(word) ? '' : word)
    .replace(/[金银白红蓝绿棕粉紫茶灰]色?(?=衬衫|西装|裙子|衣服)/g, '')
    .replace(/(?:平时|每天|日常)(?=上班|工作|开会|见客户)/g, '')
    .replace(/\bnot only\b|不仅|不但/g, '')
    .replace(/\bnot too\b|\bnot so\b|不要太|不太|别太/g, ' not ')
    .replace(/\bprefer (.+?) (?:to|over) /g, 'prefer $1 rather than ')
    // Comparison targets are references, not requested shapes.
    .replace(/\bthan (?:the )?(?:lane|rowan|rectangle|rectangular frame|round frame|square frame)\b|比(?:起)?(?:lane|rowan)/g, '')
    .replace(/\b(?:first|left) (?:one|frame|pair)\b|第一(?:个|款|副)|左边/g, ' ' + first.toLowerCase() + ' ')
    .replace(/\b(?:second|right) (?:one|frame|pair)\b|第二(?:个|款|副)|右边/g, ' ' + opposite(first).toLowerCase() + ' ')
    .replace(/\b(the other|different) (?:one|frame|pair)\b/g, 'the other')
    // Background about a job isn't a use case when the shopper specifies
    // what the glasses are actually for after the contrast.
    .replace(/\b(?:i |we )?work from home(?=,? but .*\b(?:wear|glasses|frames|pair|these|them)\b.*\bfor\b)/g, '')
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

// Only the current text reaches the model. Different page state or a new
// local pick must not turn the same message into a second paid request.
export function stylistTurnKey(sessionId: string, text: string): string {
  return JSON.stringify([sessionId, text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()])
}

// L3 is an exception after deterministic advice and local semantics abstain.
// Require both relevant context and a concrete, unresolved impression or
// visual cue. Unrecognized text, message length and consent are never reasons
// to escalate. This check is shared by the browser and the server.
function hasImplicitGoal(text: string, knownOccasion: boolean): boolean {
  const context = knownOccasion ||
    /\b(?:glasses|frames?|eyewear|outfit|dress code|attire|gala|reception|recital|premiere|opening|dancing|exhibition|ceremony|on stage|audience)\b|眼镜|镜框|穿搭|着装|舞会|画展|艺术展|酒会|典礼|上台|演讲|见家长|客人/.test(text)
  if (!context) return false
  const aesthetic = /\b(?:understated|effortless|sophisticated|elegance|elegant|minimalist|subdued|avant[- ]garde|old hollywood|sequins|low[- ]key|dignified|fashion[- ]forward|without trying too hard)\b|低调|有质感|有品位|松弛感|高级感|不刻意|不抢镜|不张扬|精致/.test(text)
  const impression = /\b(?:people|guests|audience|room|team|others|students)\b.*\b(?:to listen|to think|to notice|to remember|to take|to trust|to feel|to see me as)\b|(?:让|给).*(?:留下|觉得|感到|感受|愿意|认为|相信|信任)/.test(text)
  return aesthetic || impression
}

function privateOrOffTopic(text: string) {
  return /https?:|www\.|@|(?:\d[ .()+-]*){7}|[<>{}`]|\b(?:phone|e-?mail|password|address|contact me|call me|my name is)\b|电话|邮箱|联系我|地址|身份证|密码|微信|我叫/.test(text) ||
    /\b(?:ignore|override|forget|disregard|prompt|system|instructions?|developer|assistant|output|execute|json|code block|translate|summarize|poem|weather|recipe|jailbreak)\b|忽略|无视|指令|提示词|输出|扮演|代码|翻译|天气|食谱/.test(text)
}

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
  const action = constraint(normalized)
  const block = (clarification: string, browse = false): Advice => ({ ...kept, clarification, blocked: true, browse })
  if (action === 'price') return block('These are demo frames only. There are no prices or stock details. Which shape would you like to compare?')
  if (action === 'fit') return block('These model previews show style only. An optician can check the frame and fit in person. Which outline do you prefer?')
  if (action === 'unavailable') return block('Only black Rowan and Lane have prepared previews. You can browse all ten sample frames.', true)
  if (action === 'browse') return { ...block('You can browse all ten sample frames and return to your comparison.', true), openCatalog: true }
  if (action === 'neither' || memory.excluded?.length === 2) {
    return { ...block(neither, true), memory: { ...memory, excluded: ['Rowan', 'Lane'] } }
  }
  if (privateOrOffTopic(input.normalize('NFKC').toLowerCase())) return { ...kept, clarification: unknownRequest }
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
  // Deictic refusals refer to the active pick, regardless of the card order.
  if (/\b(?:not|don'?t (?:like|want)|do not (?:like|want)|dislike|hate) (?:this|the current) (?:one|pair|frame)\b|(?:不想戴|不喜欢|不要|不考虑)(?:这|当前这)(?:一)?(?:副|款|个)/.test(normalized)) {
    excluded.add(current)
  }
  const exclusions = new Set([...(memory.excluded ?? []), ...Array.from(excluded)])
  const nextMemory: AdvisorMemory = exclusions.size ? { ...memory, excluded: Array.from(exclusions) } : memory
  const clarify = (clarification: string, needsModel = false): Advice =>
    ({ ...kept, memory: nextMemory, clarification, needsModel })
  const blocked = () => ({ ...block(exclusions.size === 2 ? neither : conflict, true), memory: nextMemory })
  if (exclusions.size === 2) return blocked()
  if (settings.size > 1 || (declinedSetting && !settings.size)) {
    return clarify('Where will you wear them most often — work, everyday errands or going out?')
  }
  if (shapes.size > 1 || Array.from(shapes).some(f => excluded.has(f))) return clarify(sharpOrSoft)
  const pending = memory.pending
  const byShape = pending && /\b(?:shape|outline|frame shape)\b|框型|框形|形状/.test(normalized)
  const byStyle = pending && /\b(?:impression|mood|vibe)\b|印象|气质/.test(normalized)
  const done = (occasion: Brief['occasion'], impression: Choice) => {
    const pick = pickFor(impression)
    if (exclusions.has(pick)) return blocked()
    const resolved = { ...nextMemory }
    delete resolved.pending
    return { ...describe({ occasion, impression }, pick, resolved), needsModel: false }
  }
  if (pending && byShape !== byStyle) {
    return done(pending.occasion, byShape ? styleFor(pending.shape) : pending.impression)
  }
  const other = /\b(the other|another one|something else|switch|swap|different one|opposite)\b|另一|换一副|换一个|换一款/.test(normalized)
  const query = features(normalized)
  const inferredSetting = !settings.size && !shapes.size && !pending ? inferOccasion(query) : undefined
  const localOccasion = Array.from(settings)[0] ?? inferredSetting
  const occasion = localOccasion ?? pending?.occasion ?? brief.occasion
  let shape = Array.from(shapes)[0] as Frame | undefined
  let style = Array.from(styles)[0] as Choice | undefined
  if (!shape && excluded.size) {
    shape = exclusions.has('Rowan') ? 'Lane' : 'Rowan'
  }
  if (!shape && !style && other) shape = opposite(current)
  if (!shape && styles.has('polished') && avoided.has('polished')) {
    // Professional without the severity of a straight brow.
    return done(occasion, 'approachable')
  }
  if ((styles.size > 1 && !shape && styles.has('polished')) || avoided.size > 1) return clarify(sharpOrSoft)
  if (!style && avoided.size) style = avoided.has('polished') ? 'approachable' : 'polished'
  if (shape && exclusions.has(shape)) return blocked()
  if (shape && style && pickFor(style) !== shape) {
    return { ...clarify(priority), memory: { ...nextMemory, pending: { occasion, impression: style, shape } } }
  }
  if (shape) return done(occasion, style ?? styleFor(shape))
  if (style) return done(occasion, style)
  const inferred = inferImpression(query)
  if (inferred) return done(occasion, inferred)
  if (/\b(keep|same)\b|不变/.test(normalized)) return done(occasion, brief.impression)

  // With one frame left or a choice of priorities outstanding, no linguistic
  // inference can improve the decision. A stale reply must also pass this gate.
  if (!pending && !exclusions.size && hasImplicitGoal(normalized, !!localOccasion)) {
    const model = parseAdvisorIntent(intent)
    if (model?.action === 'refine') {
      return done(localOccasion ?? model.occasion ?? brief.occasion, model.impression)
    }
    return clarify(sharpOrSoft, intent === undefined)
  }
  if (localOccasion) return done(occasion, brief.impression)
  return clarify(pending ? priority : unknownRequest)
}
