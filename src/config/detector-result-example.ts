/**
 * Recorded from the actual browser Detector pipeline on 2026-12-30 using the
 * Consumer 1.5 synthetic sample portrait. This is example data, never a fallback
 * for a visitor's analysis. Provenance and reproduction evidence are kept in
 * docs/operations/evidence/2026-12-30-detector-result-example.md.
 */
export const DETECTOR_RESULT_EXAMPLE = {
  measuredShape: 'round',
  ratios: {
    faceAspectRatio: 1.203,
    foreheadToCheekWidth: 0.743,
    jawToCheekWidth: 0.881,
  },
  explanation:
    'The detector suggests a round face, with oval as the closest alternative. Try a straighter brow for definition or a round rim for a softer look.',
} as const
