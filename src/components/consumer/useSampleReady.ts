'use client'

import { useEffect, useState } from 'react'

// Static pages paint the sample before React attaches the event handlers.
// Keep navigation available, but don't advertise an interactive sample yet.
export function useSampleReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready
}
