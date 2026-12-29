'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

/** Keep user uploads and generated previews mounted during a session refresh. */
export function useWorkspaceSession() {
  const { data: session, status } = useSession()
  const [lastAuthenticatedSession, setLastAuthenticatedSession] = useState<typeof session>(null)

  useEffect(() => {
    if (status === 'authenticated' && session) {
      setLastAuthenticatedSession(session)
    } else if (status === 'unauthenticated') {
      // Never retain the authenticated UI after a real sign-out.
      setLastAuthenticatedSession(null)
    }
  }, [session, status])

  // NextAuth update() may briefly report loading with data=null. Retain the
  // mounted try-on workspace only if this gate already saw a valid session.
  const visibleSession = status === 'authenticated'
    ? session
    : status === 'loading' ? lastAuthenticatedSession : null

  return visibleSession
}
