import { advise, parseAdvisorIntent, type Brief } from '@/modules/store/domain/veyra-advisor'

const initial: Brief = { occasion: 'work', impression: 'approachable' }

describe('Veyra local stylist for prepared sample frames', () => {
  it('ties every structured answer to catalog cues and stays within the copy budget', () => {
    for (const occasion of ['work', 'everyday', 'social'] as const) {
      for (const impression of ['approachable', 'polished', 'expressive'] as const) {
        const answer = advise({ occasion, impression })
        expect(answer.pick).toBe(impression === 'polished' ? 'Lane' : 'Rowan')
        expect(answer.reason).toContain('Lane')
        expect(answer.reason).toContain('Rowan')
        expect(answer.reason.length).toBeLessThanOrEqual(145)
        expect(answer.rowan.length).toBeLessThanOrEqual(85)
        expect(answer.lane.length).toBeLessThanOrEqual(85)
        expect(answer.reason).not.toMatch(/fit|compatible|size|lighter/i)
        expect(answer.clarification).toBeUndefined()
      }
    }
  })

  it('refines a prior choice without forgetting the setting or mutating the earlier brief', () => {
    const first = advise(initial, 'I’m going to a dinner, I want to look creative')
    expect(first.brief).toEqual({ occasion: 'social', impression: 'expressive' })
    const second = advise(first.brief, 'I want a sharper look', first.pick)
    expect(second.brief).toEqual({ occasion: 'social', impression: 'polished' })
    expect(second.reason).toMatch(/going out.*straight/)
    expect(second.pick).toBe('Lane')
    const last = advise(second.brief, 'I prefer a softer look', second.pick)
    expect(last.pick).toBe('Rowan')
    expect(last.brief.occasion).toBe('social')
    expect(advise(last.brief, 'Show me the other one', last.pick).pick).toBe('Lane')
    expect(initial).toEqual({ occasion: 'work', impression: 'approachable' })
  })

  it.each([
    ['A little more definition for Zoom meetings', 'work', 'Lane'],
    ['I usually wear round frames. This time I want sharper lines.', 'work', 'Lane'],
    ['I prefer Lane over Rowan', 'work', 'Lane'],
    ['Anything but round for the weekend', 'everyday', 'Lane'],
    ['Not for work, for dinner, please', 'social', 'Rowan'],
    ['I don’t like boxy frames on video calls', 'work', 'Rowan'],
    ['Rowan is too round', 'work', 'Lane'],
    ['Lane feels too formal', 'work', 'Rowan'],
    ['Something softer than Lane', 'work', 'Rowan'],
    ['I want a polished look, not casual', 'work', 'Lane'],
    ['I want less formal frames for a date', 'social', 'Rowan'],
    ['I want a bolder look for the weekend', 'everyday', 'Rowan'],
    ['周末戴，想更干练一点', 'everyday', 'Lane'],
    ['去面试，不要太严肃', 'work', 'Rowan'],
    ['工作戴，圆框太柔和了', 'work', 'Lane'],
    ['我不喜欢方框，希望显得亲切', 'work', 'Rowan'],
    ['不是上班，想约会时戴得有个性', 'social', 'Rowan'],
    ['每天都戴，不喜欢圆框', 'everyday', 'Lane'],
    ['这个太圆了', 'work', 'Lane'],
    ['I want to look professional, but not too formal.', 'work', 'Rowan'],
    ['去见客户，想显得专业，但不要太正式', 'work', 'Rowan'],
    ['Why not Lane?', 'work', 'Rowan'],
  ])('interprets %s', (words, occasion, pick) => {
    const answer = advise(initial, words)
    expect(answer.clarification).toBeUndefined()
    expect(answer.brief.occasion).toBe(occasion)
    expect(answer.pick).toBe(pick)
  })

  it.each([
    ['Softer and sharper', 'prefer'],
    ['Round or square?', 'prefer'],
    ['I want a professional look but I dislike square frames', 'prioritize'],
    ['Avoid round or square', 'Neither'],
    ['not for work', 'Where'],
    ['上班还是约会', 'Where'],
    ['neither of these', 'Neither'],
    ['I need a 50mm bridge', 'optician'],
    ['What suits a round face?', 'optician'],
    ['适合我的脸型吗', 'optician'],
    ['Which is cheaper?', 'prices'],
    ['Can I buy Rowan?', 'prices'],
    ['多少钱', 'prices'],
    ['no more black glasses', 'Only black'],
    ['I want gold aviators', 'Only black'],
    ['<script>alert(1)</script>', 'describing'],
    ['I want a watch', 'describing'],
  ])('does not replace the current recommendation when unsure about %s', (words, check) => {
    const previous = advise(initial, 'I prefer a rectangular frame for a dinner')
    const answer = advise(previous.brief, words, previous.pick)
    expect(answer.clarification).toContain(check)
    expect(answer.brief).toEqual(previous.brief)
    expect(answer.reason).toEqual(previous.reason)
    expect(answer.pick).toBe('Lane')
  })

  it.each(['Why not Rowan?', 'Compare Rowan and Lane', '两款有什么区别？'])('answers %s without changing my choice', words => {
    const prior = advise(initial, 'sharper for dinner')
    const answer = advise(prior.brief, words, prior.pick)
    expect(answer.explanation).toMatch(/Lane.*going out.*Rowan/)
    expect(answer.brief).toEqual(prior.brief)
  })

  it('bounds the text passed to the intent model', () => {
    expect(advise(initial, 'sharper'.repeat(1000)).clarification).toMatch(/short sentence/)
  })

  // Queries not in the example corpus. Change both original values so a
  // preserved answer cannot pass as successful inference.
  it.each([
    ['I meet parents as a teacher and don’t want to look intimidating', 'work', 'approachable'],
    ['I’m pitching investors and want to look like I’m in charge', 'work', 'polished'],
    ['I’ll be giving talks and want to project executive presence', 'work', 'polished'],
    ['要去做汇报，希望显得有气场', 'work', 'polished'],
    ['去接孩子放学，希望自己看起来好相处', 'everyday', 'approachable'],
    ['I am seeing friends and want to draw some attention', 'social', 'expressive'],
    ['I want to look put together for drinks with a friend', 'social', 'polished'],
  ])('infers an indirect goal and a setting from %s', (words, occasion, impression) => {
    const answer = advise({
      occasion: occasion === 'social' ? 'everyday' : 'social',
      impression: impression === 'polished' ? 'approachable' : 'polished',
    }, words)
    expect(answer.clarification).toBeUndefined()
    expect(answer.brief).toEqual({ occasion, impression })
    expect(answer.pick).toBe(impression === 'polished' ? 'Lane' : 'Rowan')
  })
})

// Replay the original product review unchanged. Each row starts with the same
// work / approachable brief. The follow-up tests below keep actual turn state.
describe('bilingual shopper feedback on Veyra', () => {
  const replies: Record<string, RegExp> = {
    clarify: /prefer|prioritize/,
    neither: /Neither/,
    setting: /Where/,
    price: /prices/,
    fit: /optician/,
    color: /Only black/,
  }
  it.each([
    ['I don’t like round glasses', 'Lane'],
    ['I prefer rectangular to round', 'Lane'],
    ['I want straight lines but no corners', 'clarify'],
    ['I don’t want to look too serious', 'Rowan'],
    ['I want to be taken seriously at a board meeting', 'Lane'],
    ['我希望更干练，但我不喜欢方框', 'clarify'],
    ['我不喜欢圆框，方框也不要', 'neither'],
    ['I don’t want Rowan or Lane', 'neither'],
    ['I want something for work AND a wedding', 'setting'],
    ['Neither works, show me more', 'neither'],
    ['Why should I choose Lane over Rowan?', 'explain'],
    ['Which one makes me look more approachable?', 'explain'],
    ['What makes Rowan better for work?', 'explain'],
    ['How is Lane different from Rowan?', 'explain'],
    ['I like Rowan but can I get it in clear?', 'color'],
    ['I want a translucent frame', 'color'],
    ['我想要一副白色镜框，适合上班用', 'color'],
    ['不要黑框，换个颜色', 'color'],
    ['不戴黑色的，我更喜欢棕色', 'color'],
    ['I have a low nose bridge. Will they slide down?', 'fit'],
    ['My glasses keep sliding down. Will Lane stay put?', 'fit'],
    ['I have a strong prescription, which one is better?', 'fit'],
    ['这副眼镜多重？', 'fit'],
    ['镜腿会不会夹头？', 'fit'],
    ['Which one is under $100?', 'price'],
    ['Can you suggest a pair under 100 dollars?', 'price'],
    ['I wear these on Zoom but also on dates', 'setting'],
    ['去给客户做汇报，想看起来更有说服力', 'Lane'],
    ['我在银行上班，想专业一些，不喜欢圆形', 'Lane'],
    ['I like the first one better', 'Rowan'],
    ['I want the second one', 'Lane'],
    ['Both are too dark', 'color'],
    ['I want to look less formal than Lane', 'Rowan'],
    ['我想换成日常休闲的，别太商务', 'Rowan'],
    ['我不是要换镜框，我想知道为什么选这款', 'explain'],
    ['I actually want these for a wedding, something bold', 'Rowan'],
    ['I already have round glasses and want something different', 'Lane'],
    ['我已经有一副圆框了，想换个风格', 'Lane'],
    ['I need glasses to meet clients, under $100, sharp but not severe', 'price'],
    ['I want the opposite of what you picked', 'Lane'],
  ])('responds to %s', (text, expected) => {
    const result = advise(initial, text)
    if (expected === 'Rowan' || expected === 'Lane') {
      expect(result.pick).toEqual(expected)
      expect(result.clarification || result.explanation).toBeUndefined()
    } else {
      expect(result.brief).toEqual(initial)
      if (expected === 'explain') expect(result.explanation).toMatch(/Rowan.*Lane/)
      else expect(result.clarification).toMatch(replies[expected])
    }
  })

  it.each([
    ['The shape matters more', 'Rowan'],
    ['The round one', 'Rowan'],
    ['优先考虑框型', 'Rowan'],
    ['Prioritize the impression', 'Lane'],
    ['更重视印象', 'Lane'],
  ])('retains an unresolved occasion when answering “%s”', (reply, pick) => {
    const pending = advise(initial, 'I want a round frame for dinner but also a polished look')
    expect(pending.memory.pending).toEqual({ occasion: 'social', impression: 'polished', shape: 'Rowan' })
    const interim = advise(initial, 'Is this for sale?', pending.pick, pending.memory)
    expect(interim.blocked).toBe(true)
    const resolved = advise(initial, reply, interim.pick, interim.memory)
    expect(resolved.clarification).toBeUndefined()
    expect(resolved.memory.pending).toBeUndefined()
    expect(resolved.pick).toBe(pick)
    expect(resolved.brief.occasion).toBe('social')
    expect(resolved.reason).toContain('going out')
  })

  it('interprets ordinals in the displayed order without assuming the stylist pick is first', () => {
    expect(advise(initial, '第一副', 'Rowan', { first: 'Lane' }).pick).toBe('Lane')
    expect(advise(initial, 'the second frame', 'Lane', { first: 'Lane' }).pick).toBe('Rowan')
  })

  it('remembers hard exclusions across manual edits, more requests, and model turns', () => {
    const negative = advise(initial, 'No round frames')
    expect(negative.memory.excluded).toEqual(['Rowan'])
    expect(negative.pick).toBe('Lane')
    const forbidden = [advise(initial, '', undefined, negative.memory),
      advise(negative.brief, 'softer', 'Lane', negative.memory),
      advise(negative.brief, 'something else', 'Lane', negative.memory, { action: 'refine', shape: 'Rowan' })]
    for (const turn of forbidden) {
      expect(turn.blocked && turn.browse).toBe(true)
      expect(turn.clarification).toMatch(/excluded/)
    }
    const none = advise(negative.brief, '方框也不要', 'Lane', negative.memory)
    expect(none.memory.excluded).toEqual(['Rowan', 'Lane'])
    expect(none.blocked && none.browse).toBe(true)
    expect(advise(initial, 'sharper', 'Lane', none.memory).blocked).toBe(true)
    expect(advise(initial, 'Browse the collection')).toMatchObject({ browse: true, openCatalog: true })
  })

  it('fills implicit goals with validated model slots and keeps explicit occasion and local copy', () => {
    const text = 'I’m at work and I need the room to listen when I walk in'
    const local = advise(initial, text)
    expect(local.needsModel).toBe(true)
    const answer = advise(initial, text, 'Rowan', {}, {
      action: 'refine', occasion: 'social', impression: 'polished',
    })
    expect(answer.pick).toEqual('Lane')
    expect(answer.brief).toEqual({ occasion: 'work', impression: 'polished' })
    expect(answer.needsModel).toBe(false)
    expect(JSON.stringify(answer)).not.toContain(text)
    const implicit = advise(initial, 'There will be dancing afterwards and everyone wears sequins', 'Rowan', {}, {
      action: 'refine', occasion: 'social', impression: 'expressive',
    })
    expect(implicit.brief).toEqual({ occasion: 'social', impression: 'expressive' })
    expect(implicit.reason).toMatch(/going out.*bold/)
  })

  it('treats a model interpretation as a proposal, never a source of inventory, fit, or price', () => {
    const claim = { action: 'refine', shape: 'Lane' }
    for (const message of ['Do they slide?', 'Is Lane under $20?', 'Can I get a silver Lane?', 'Neither']) {
      const answer = advise(initial, message, 'Rowan', {}, claim)
      expect(answer.blocked).toBe(true)
      expect(answer.pick).toBe('Rowan')
      expect(answer.needsModel).toBeFalsy()
    }
    const pending = advise(initial, 'I need a round frame that looks polished at a wedding')
    const answer = advise(initial, 'The vibe comes first', 'Rowan', pending.memory, { action: 'prioritize_impression' })
    expect(answer.brief).toEqual({ occasion: 'social', impression: 'polished' })
  })

  it('discards untrusted intent fields and malformed proposals without losing the offline reply', () => {
    const message = 'sharper'
    for (const intent of [null, [], {}, { action: 'refine' }, { action: 'refine', shape: 'Other' },
      { action: 'refine', excluded: ['Lane', 'Lane'] },
      { action: 'refine', excluded: ['Rowan'], shape: 'Rowan' },
      { action: 'price', amount: 5 }, { action: 'refine', impression: 'sweet' },
      { action: 'refine', occasion: 'work', reason: 'Unsupported claim' },
      { action: 'order' }, { action: 'refine', occasion: 'constructor' }]) {
      expect(parseAdvisorIntent(intent)).toBeNull()
      expect(advise(initial, message, 'Rowan', {}, intent)).toEqual(advise(initial, message))
    }
  })
})

describe('Comparison targets and context', () => {
  const brief: Brief = { occasion: 'work', impression: 'polished' }
  it('distinguishes outfit color from the requested frame color', () => {
    expect(advise(brief, 'I like round, but I wear blue shirts')).toMatchObject({ pick: 'Rowan' })
    expect(advise(brief, 'Which one comes in amber?').clarification).toContain('Only black')
    expect(advise(brief, 'I want a blue frame with white shirts').clarification).toContain('Only black')
  })
  it('keeps reference frames distinct from desired frames', () => {
    expect(advise(brief, 'I prefer something gentler than the rectangle')).toMatchObject({ pick: 'Rowan' })
    expect(advise(brief, 'I want the left one', 'Lane', { first: 'Rowan' }).pick).toBe('Rowan')
    expect(advise(brief, 'Can I see all ten instead?').openCatalog).toBe(true)
  })
  it('compares against the goal without changing the selected pair', () => {
    const result = advise(brief, 'Which one looks more approachable?')
    expect(result.explanation).toMatch(/Rowan.*approachable.*Lane/)
    expect(result.pick).toBe('Lane')
    expect(result.brief).toEqual(brief)
  })
})
