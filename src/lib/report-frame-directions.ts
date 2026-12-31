import type { FaceAnalysisFullResult } from '@/types/face-analysis'

// Ranked cards are the purchase contract. Old reports can have only guidance
// or free-form labels. Fill gaps from that same report, never another catalog.
export function reportDirections(full: FaceAnalysisFullResult) {
  const labels = (values: unknown) => Array.isArray(values)
    ? values.filter((v): v is string => typeof v === 'string' && !!v.trim()).map(v => v.trim())
    : []
  const names = (items: FaceAnalysisFullResult['frameRecommendations']) =>
    Array.isArray(items) ? labels(items.map(item => item?.displayName || item?.type)) : []
  const ranked = names(full.frameRecommendations)
  const avoid = names(full.avoidRecommendations)
  const guidance = labels(full.tryOnGuidance?.topStyles)
  const wear = ranked.length || guidance.length ? [...ranked, ...guidance] : labels(full.bestFrames)
  return {
    wear: Array.from(new Set(wear)).slice(0, 4),
    avoid: avoid.length ? avoid : labels(full.framesToAvoid),
  }
}
