import { stylistPreferenceScore, stylistReason, stylistVerdict } from '@/modules/store/domain/stylist-guidance'

const lane = { name: 'VT Lane', shape: 'rectangle', color: 'black', styleTags: ['classic', 'professional'] }
const rowan = { name: 'VT Rowan', shape: 'round', color: 'black', styleTags: ['classic', 'creative'] }

it('changes the first choice when the shopper wants to soften a work look', () => {
  const structured = { occasion: 'work', impression: 'polished' } as const
  const softer = { occasion: 'work', impression: 'approachable' } as const
  expect(stylistPreferenceScore(lane, structured)).toBeGreaterThan(stylistPreferenceScore(rowan, structured))
  expect(stylistPreferenceScore(rowan, softer)).toBeGreaterThan(stylistPreferenceScore(lane, softer))
  expect(stylistPreferenceScore(lane, {})).toBe(0)
  expect(stylistReason(rowan, softer, 0, { faceShape: 'oval' })).toMatch(/approachable.*at work.*oval/)
  expect(stylistReason(lane, structured, 0)).not.toMatch(/width|size|oval|comfortable/i)
  expect(stylistVerdict([rowan, lane])).toMatch(/VT Rowan.*softer.*VT Lane.*sharper/)
  expect(stylistVerdict([lane])).not.toContain('VT Rowan')
  expect(stylistVerdict([])).toBe('')
})

it('explains differences in finish between two oval designs', () => {
  expect(stylistReason({ shape: 'oval', color: 'gold' }, {}, 0)).toContain('warm accent')
  expect(stylistReason({ shape: 'oval', color: 'dark metal appearance' }, {}, 1)).toContain('muted')
})

test('the comparison keeps the requested occasion and impression', () => {
  const pick = { name: 'Lane', shape: 'rectangle' }
  const second = { name: 'Rowan', shape: 'round' }
  expect(stylistVerdict([pick, second], {occasion:'work',impression:'polished'})).toMatch(/For work.*Lane.*polished.*Rowan/)
  expect(stylistVerdict([second, pick], {occasion:'work',impression:'approachable'})).toMatch(/For work.*Rowan.*approachable.*Lane/)
})

test('a social outing changes the comparison cue even when the same frame wins', () => {
  const work = stylistVerdict([rowan, lane], {occasion:'work',impression:'approachable'})
  const social = stylistVerdict([rowan, lane], {occasion:'social',impression:'approachable'})
  expect(work).toMatch(/tailored work look/)
  expect(social).toMatch(/simple outfit/)
  expect(stylistVerdict([rowan], {occasion:'work', impression:'polished'})).toMatch(/you chose VT Rowan.*polished.*straighter/)
})

test('the requested impression outranks even a strongly tagged occasion match', () => {
  const preference = { occasion:'work', impression:'polished' } as const
  const straight = { shape:'rectangle' }
  const softer = { shape:'oval', styleTags:['classic', 'professional'] }
  expect(stylistPreferenceScore(straight, preference)).toBeGreaterThan(stylistPreferenceScore(softer, preference))
})
