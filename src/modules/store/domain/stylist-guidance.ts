import type { StylistFilters } from '../contracts/requests'
import type { ShopperAnalysisSignals } from './ranking'

type Intent = Pick<StylistFilters, 'occasion' | 'impression'>
type Features = { shape?: string | null; color?: string | null; styleTags?: readonly string[] | null }
type DescribedFrame = Features & { name: string; reason?: string | null }

const normalize = (text?: string | null) => text?.toLowerCase().trim() ?? ''

// Subjective styling cues only. Never infer physical dimensions, weight or fit from a picture.
const profiles = {
  rectangle: ['straight edges bring definition around the eyes', 'a sharper outline', 'a softer look', 5, 0, 1],
  round: ['round rims soften the overall look', 'a softer look', 'a sharper outline', 1, 5, 4],
  oval: ['gentle curves keep the eye line soft', 'a subtle curve', 'a more graphic outline', 3, 4, 0],
  browline: ['the pronounced top edge draws attention to the brows', 'a strong brow line', 'less emphasis on the brow', 4, 1, 3],
  aviator: ['the drop-shaped lenses give a retro accent', 'a retro accent', 'a more understated look', 1, 2, 4],
  'cat-eye': ['upswept corners add a playful lift', 'a playful upsweep', 'a quieter silhouette', 2, 2, 5],
  'soft-square': ['rounded corners soften a structured shape', 'structure with softer edges', 'a bolder silhouette', 4, 4, 1],
  geometric: ['angular rims give the look a graphic edge', 'a distinctive angular line', 'a gentler outline', 2, 0, 5],
} as const
function profileOf(frame: Features) {
  const shape = normalize(frame.shape)
  return Object.prototype.hasOwnProperty.call(profiles, shape) ? profiles[shape as keyof typeof profiles] : undefined
}

const settings = { work: 'For work', everyday: 'For everyday wear', social: 'For going out' }
const goals = { polished: 'polished', approachable: 'approachable', expressive: 'expressive' }

function impressionScore(frame: Features, intent: Intent) {
  const profile = profileOf(frame)
  if (!intent.impression || !profile) return 0
  return profile[{ polished: 3, approachable: 4, expressive: 5 }[intent.impression] as 3 | 4 | 5]
}

/** Soft cues rank already eligible variants. A shopper's desired impression takes priority over an occasion stereotype. */
export function stylistPreferenceScore(frame: Features, intent: Intent): number {
  const tags = new Set(frame.styleTags?.map(normalize))
  const tag = (value: string) => Number(tags.has(value))
  const setting = intent.occasion ? {
    work: 3 * tag('professional') + tag('classic'),
    everyday: 2 * tag('classic') + 2 * tag('minimal'),
    social: 2 * tag('creative') + 2 * tag('bold'),
  }[intent.occasion] : 0
  const goal = intent.impression ? {
    polished: tag('professional'),
    approachable: tag('classic'),
    expressive: tag('creative'),
  }[intent.impression] : 0
  return setting + 5 * impressionScore(frame, intent) + goal
}

function detail(frame: Features) {
  const color = normalize(frame.color)
  if (color === 'gold') return 'Gold adds a warm accent.'
  if (color === 'dark metal appearance') return 'The dark finish gives a more muted effect.'
  if (color === 'crystal / transparent appearance') return 'The clear finish keeps the outline subtle.'
  if (color === 'warm tortoise appearance') return 'Warm tortoise adds a hint of pattern.'
  if (color === 'silver') return 'Silver gives a cooler accent.'
  if (color === 'black and silver appearance') return 'Black and silver give a two-tone effect.'
  if (color === 'black') return 'Black makes the outline stand out.'
  return ''
}

// The shopper can compare a specific feature in the portraits. These cues concern
// visual style only, and never claim to measure where a frame sits on their face.
const lookCloser = {
  work: {
    rectangle: 'For video calls, notice how the straight top edge draws attention to the eyes.',
    round: 'Look at the curve below the eyes. It softens a tailored work look.',
  },
  everyday: {
    rectangle: 'Picture it with a plain tee. The clean corners add structure on their own.',
    round: 'Picture it with a plain tee. The curved outline keeps the look relaxed.',
  },
  social: {
    rectangle: 'With a bold outfit, the clean lines keep the focus on your eyes.',
    round: 'With a simple outfit, the circular outline becomes the focal point.',
  },
} as const

function occasionCue(frame: Features, intent: Intent): string {
  const shape = normalize(frame.shape)
  return intent.occasion && (shape === 'round' || shape === 'rectangle')
    ? lookCloser[intent.occasion][shape]
    : ''
}

export function stylistReason(frame: Features, intent: Intent, index: number, signals?: ShopperAnalysisSignals): string {
  const profile = profileOf(frame)
  if (!profile) return detail(frame) || 'Compare the outline with a pair you already like.'
  const goal = intent.impression && impressionScore(frame, intent) >= 3 ? goals[intent.impression] : ''
  const setting = intent.occasion ? settings[intent.occasion] : 'For a first look'
  const when = intent.occasion ? { work: ' at work', everyday: ' every day', social: ' when going out' }[intent.occasion] : ''
  const lead = goal ? 'For ' + (goal === 'polished' ? 'a ' : 'an ') + goal + ' look' + when : setting
  const shape = normalize(frame.shape)
  const oval = normalize(signals?.faceShape) === 'oval'
  const faceCue = oval && shape === 'rectangle'
    ? 'The corners stand out against the oval demo face.'
    : oval && shape === 'round'
      ? 'The lower rims follow the curve of the oval demo face.'
      : ''
  const color = detail(frame)
  const conflict = intent.impression && !goal
    ? 'Choose this for ' + profile[1] + '. ' + {
        polished: 'It takes a more relaxed direction.',
        approachable: 'It adds a little more structure.',
        expressive: 'It keeps the look understated.',
      }[intent.impression]
    : ''
  const reason = index === 0 ? lead + ', ' + profile[0] + '.' : 'Choose this for ' + profile[1] + '.'
  if (conflict) return faceCue ? reason + ' ' + faceCue : conflict
  return [reason, faceCue || occasionCue(frame, intent) || color].filter(Boolean).join(' ')
}

/** Expects selected frames in original recommendation order, never click order. */
export function stylistVerdict(frames: readonly DescribedFrame[], intent: Intent = {}): string {
  const [first, next] = frames
  if (!first) return ''
  const pick = profileOf(first)
  const alternative = next && profileOf(next)
  const context = intent.occasion ? settings[intent.occasion] + ', ' : ''
  const goal = intent.impression && impressionScore(first, intent) >= 3 ? intent.impression : ''
  const benefit = goal ? ' for ' + (goal === 'polished' ? 'a ' : 'an ') + goal + ' look' : pick ? ' for ' + pick[1] : ''
  const opening = context + (next ? 'I’d start with ' : 'you chose ') + first.name + benefit + '.'
  const cue = occasionCue(first, intent)
  let tradeoff = ''
  if (!goal && intent.impression && pick) {
    tradeoff = 'For a more ' + intent.impression + ' look, try ' + {
      polished: 'a straighter top edge',
      approachable: 'a softer curve',
      expressive: 'a more distinctive outline',
    }[intent.impression] + '.'
  } else if (next && alternative && alternative !== pick) {
    tradeoff = 'Choose ' + next.name + ' for ' + alternative[1] + '.'
  } else if (next) {
    tradeoff = 'Compare the finish with ' + next.name + '.'
  }
  return [opening.charAt(0).toUpperCase() + opening.slice(1), cue, tradeoff].filter(Boolean).join(' ')
}
