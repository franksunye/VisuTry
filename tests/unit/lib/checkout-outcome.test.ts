import { checkoutOutcome, followVerifiedReturn } from '@/lib/checkout-outcome'

beforeEach(() => {
  sessionStorage.clear()
  jest.useFakeTimers()
})
afterEach(() => { jest.useRealTimers() })

it.each([
  ['try_on', 'tryon_started', 'tryon_completed'],
  ['frame_compare', 'comparison_created', 'comparison_completed'],
  ['face_analysis_start', 'face_analysis_started', 'face_analysis_completed'],
])('counts one successful %s task after verification, not a click or failure', (source, start, complete) => {
  followVerifiedReturn(source)
  expect(checkoutOutcome(complete, {})).toBeUndefined()
  expect(checkoutOutcome(start, {})).toBeUndefined()
  expect(checkoutOutcome(complete, { success: false })).toBeUndefined()
  jest.advanceTimersByTime(590000)
  expect(checkoutOutcome(complete, {})).toEqual({ product_path: source, success: true, elapsed_seconds: 590 })
  expect(checkoutOutcome(complete, {})).toBeUndefined()
})

it('matches the exact report locally and excludes late completions', () => {
  followVerifiedReturn('face_analysis_unlock', 'report')
  expect(checkoutOutcome('face_analysis_unlock_success', { task_id: 'other' })).toBeUndefined()
  expect(checkoutOutcome('face_analysis_unlock_success', { task_id: 'report' })).toEqual({
    product_path: 'face_analysis_unlock', success: true, elapsed_seconds: 0,
  })
  followVerifiedReturn('try_on')
  checkoutOutcome('tryon_started', {})
  jest.advanceTimersByTime(600001)
  expect(checkoutOutcome('tryon_completed', {})).toBeUndefined()
})
