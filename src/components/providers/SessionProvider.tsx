"use client"

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react"
import { Session } from "next-auth"
import { ReactNode, useEffect, useState } from "react"

interface SessionProviderProps {
  children: ReactNode
  session?: Session | null
  pausePollingWhenHidden?: boolean
}

/**
 * Enhanced SessionProvider with automatic retry and error recovery
 * 
 * Configuration:
 * - refetchInterval: 5 minutes - periodically refresh session to stay in sync
 * - refetchOnWindowFocus: true - refresh when user returns to tab
 * - refetchWhenOffline: false - don't attempt refresh when offline (prevents CLIENT_FETCH_ERROR)
 */
export function SessionProvider({ children, session, pausePollingWhenHidden = false }: SessionProviderProps) {
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (!pausePollingWhenHidden) return
    const syncVisibility = () => setPaused(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', syncVisibility)
    syncVisibility()
    return () => document.removeEventListener('visibilitychange', syncVisibility)
  }, [pausePollingWhenHidden])

  // Log session fetch errors for debugging
  useEffect(() => {
    const handleOnline = () => {
      console.log('[SessionProvider] Network online, session will refresh automatically')
    }
    const handleOffline = () => {
      console.log('[SessionProvider] Network offline, session refresh paused')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return (
    <NextAuthSessionProvider 
      session={session}
      // Leave startup, cross-tab events and the visibility refresh to NextAuth.
      refetchInterval={pausePollingWhenHidden && paused ? 0 : 5 * 60}
      // Refetch when user returns to the tab
      refetchOnWindowFocus={true}
      // Don't refetch when browser is offline to prevent CLIENT_FETCH_ERROR
      refetchWhenOffline={false}
    >
      {children}
    </NextAuthSessionProvider>
  )
}
