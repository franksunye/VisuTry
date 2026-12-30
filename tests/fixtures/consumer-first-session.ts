// Synthetic account and report shared by the initial checkout and account revisit tests.
export const TASK_ID = 'consumer-first-session-fix-review-task'

export const freeSession = {
  expires: '2099-01-01T00:00:00.000Z',
  user: {
    id: 'consumer-fix-mock-user',
    name: 'Test Shopper',
    email: 'consumer-fix@example.test',
    role: 'USER',
    freeTrialsUsed: 0,
    creditsPurchased: 0,
    creditsUsed: 0,
    isPremium: false,
    isPremiumActive: false,
    remainingTrials: 1,
    premiumUsageCount: 0,
    premiumExpiresAt: null,
    currentSubscriptionType: null,
  },
}

export const spentSession = {
  ...freeSession,
  user: { ...freeSession.user, freeTrialsUsed: 1, remainingTrials: 0 },
}

export const paidSession = {
  ...spentSession,
  user: { ...spentSession.user, creditsPurchased: 30, remainingTrials: 30 },
}

const basicResult = {
  faceShape: 'oval',
  faceShapeDisplayName: 'Oval Face',
  confidence: 0.91,
  summary: 'Balanced proportions with a softly rounded jawline.',
  keyFeatures: ['Balanced forehead', 'Soft jawline', 'Even face proportions'],
  analysisSource: 'ai-assisted',
}
const commonTask = {
  id: TASK_ID,
  status: 'completed',
  userImageUrl: '',
  detectedShape: 'oval',
  confidence: 0.91,
  basicResult,
  createdAt: '2026-11-19T00:00:00Z',
  errorMessage: null,
  progress: 100,
}
export const lockedTask = {
  success: true,
  data: {
    ...commonTask,
    reportUnlocked: false,
    fullResult: null,
    lockedTeaser: {
      bestFrames: ['Round', 'Aviator'],
      framesToAvoid: ['Very narrow'],
      catalogRecommendedStyles: ['round', 'aviator'],
    },
  },
}
export const unlockedTask = {
  success: true,
  data: {
    ...commonTask,
    reportUnlocked: true,
    userImageUrl: '/assets/face-analysis/model-face-square-report.jpg',
    lockedTeaser: null,
    fullResult: {
      ...basicResult,
      bestFrames: ['Round', 'Aviator'],
      framesToAvoid: ['Very narrow'],
      catalogRecommendedStyles: ['round', 'aviator'],
      overview: {
        summary: 'Explore gentle curves and balanced bridge widths.',
        strengths: ['Balanced proportions', 'Soft jawline', 'Versatile frame options'],
      },
      metrics: [],
      frameRecommendations: [{ type: 'round', displayName: 'Round', score: 90, reason: 'Balanced outline', stylingNote: 'Try this shape.' }],
      avoidRecommendations: [{ type: 'square', displayName: 'Square', score: 40, reason: 'Less softening', stylingNote: 'Try another shape.' }],
      styleTips: [{ title: 'Explore contrast', body: 'Try rim widths that frame your features.' }],
      tryOnGuidance: { topStyles: ['Round', 'Aviator', 'Oval', 'Browline'], note: 'Try these directions on your photo.' },
    },
  },
}

export function guardIsolation() {
  if (process.env.NODE_ENV !== 'test' || process.env.ENABLE_MOCKS !== 'true' || process.env.TEST_MODE !== 'true') {
    throw new Error('Release E2E requires NODE_ENV=test ENABLE_MOCKS=true TEST_MODE=true')
  }
  if (process.env.PLAYWRIGHT_BASE_URL) {
    const url = new URL(process.env.PLAYWRIGHT_BASE_URL)
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      throw new Error('Release E2E refuses remote/production URL')
    }
  }
}
