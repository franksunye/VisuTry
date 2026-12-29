import { createContext } from 'react'

// Only the owned flagship launcher opts into the full-screen guided UI.
export const VeyraClose = createContext<(() => void) | null>(null)
