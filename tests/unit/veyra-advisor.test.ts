import { advise, type Brief } from '@/modules/store/domain/veyra-advisor'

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
