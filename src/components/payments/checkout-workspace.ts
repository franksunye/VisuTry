import { createContext, type MutableRefObject } from 'react'
import type { FirstLook } from './checkout-draft'

export type FrameSelection = {
  firstLook?: FirstLook
  original?: File
  ids: string[]
  restore: (ids: string[], firstLook?: FirstLook) => boolean
}

export const CheckoutFrames = createContext<MutableRefObject<FrameSelection | null> | null>(null)

// Bind to each mounted input. Do not rely on the browser accepting a synthetic
// FileList, or count a change event as a successfully prepared preview.
export const checkoutInputs = new WeakMap<HTMLInputElement, {
  file?: File
  unavailable: boolean
  restore: (file: File) => Promise<boolean>
}>()
