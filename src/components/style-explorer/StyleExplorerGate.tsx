'use client'

import { useWorkspaceSession } from '@/components/try-on/useWorkspaceSession'
import { AutoRefreshWrapper } from '@/components/payments/AutoRefreshWrapper'
import { ConversionPaywallBoundary } from '@/components/payments/ConversionPaywallBoundary'
import { CreditExhaustedSurface } from '@/components/payments/CreditExhaustedBar'
import { StyleExplorerInterface } from '@/components/style-explorer/StyleExplorerInterface'
import { StyleExplorerMarketing } from '@/components/style-explorer/StyleExplorerMarketing'

interface StyleExplorerGateProps {
  locale: string
  signInHref: string
  faceAnalysisTaskId?: string | null
}

/**
 * Client-side gate for the Style Explorer page.
 *
 * Replaces the previous server-side getServerSession check so the page can be
 * fully static-rendered. The session is resolved on the client via useSession(),
 * which fetches /api/auth/session on mount.
 */
export function StyleExplorerGate({ locale, signInHref, faceAnalysisTaskId }: StyleExplorerGateProps) {
  const session = useWorkspaceSession()

  if (!session) {
    return <StyleExplorerMarketing locale={locale} signInHref={signInHref} />
  }

  const initialRemainingCredits = session.user?.remainingTrials ?? 0

  return (
    <AutoRefreshWrapper>
      <ConversionPaywallBoundary source="style_explorer">
        <CreditExhaustedSurface
          kind="style_explorer"
          availableCredits={initialRemainingCredits}
          requiredCredits={4}
        >
          <StyleExplorerInterface
            initialRemainingCredits={initialRemainingCredits}
            faceAnalysisTaskId={faceAnalysisTaskId}
          />
        </CreditExhaustedSurface>
      </ConversionPaywallBoundary>
    </AutoRefreshWrapper>
  )
}
