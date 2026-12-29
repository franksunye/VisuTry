'use client'

import { useWorkspaceSession } from './useWorkspaceSession'
import { ReactNode } from 'react'
import { AutoRefreshWrapper } from '@/components/payments/AutoRefreshWrapper'
import { ConversionPaywallBoundary } from '@/components/payments/ConversionPaywallBoundary'
import { CreditExhaustedSurface } from '@/components/payments/CreditExhaustedBar'
import s from './Studio.module.css'
import { TryOnInterface } from '@/components/try-on/TryOnInterface'
import type { TryOnType } from '@/config/try-on-types'

interface TryOnGateProps {
  tryOnType: TryOnType
  landing: ReactNode
  structuredData?: Record<string, unknown>
}

/**
 * Client-side gate for the Try-On page.
 *
 * Shows the server-rendered landing content until authentication succeeds,
 * and again after sign-out. A background NextAuth session refresh must not
 * unmount TryOnInterface and discard an already-generated result.
 * Quota-exhausted purchase actions stay inside the current try-on context.
 */
export function TryOnGate({ tryOnType, landing, structuredData }: TryOnGateProps) {
  const visibleSession = useWorkspaceSession()

  if (!visibleSession) {
    return <>{landing}</>
  }

  const remainingCredits = visibleSession.user?.remainingTrials ?? 0

  return (
    <AutoRefreshWrapper>
      <ConversionPaywallBoundary source="try_on">
        <CreditExhaustedSurface kind="try_on" availableCredits={remainingCredits} requiredCredits={1}>
          <div className={`container mx-auto px-4 py-8 ${s.gate}`}>
            {structuredData && (
              <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
              />
            )}
            <TryOnInterface type={tryOnType} />
          </div>
        </CreditExhaustedSurface>
      </ConversionPaywallBoundary>
    </AutoRefreshWrapper>
  )
}
